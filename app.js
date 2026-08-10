    import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
    import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';

    // --- Configuration ---
    const CLOTH_SIZE = 50;  
    const CLOTH_COUNT = 40; 

    const CONFIG = {
        resolution: 20,     // Default Poly Count
        gravity: -0.8,
        friction: 0.96,     
        stiffness: 1.0,
        tearStrain: 3.0,
        interactionRadius: 15,
        interactionForce: 3.0,
        turbulence: 0.0,
        toneShift: 0.0,
        chaos: 0.0,
        opacity: 0.95,
        wireframe: true,
        reset: () => window.location.reload()
    };

    // --- Shader Code ---
    const vertexShader = `
        varying vec3 vViewPosition;
        varying vec3 vNormal;
        varying float vDistortion;

        void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            vViewPosition = -mvPosition.xyz;
            vNormal = normalMatrix * normal;
            vDistortion = position.y; 
        }
    `;

    const fragmentShader = `
        uniform vec3 uColorHigh;
        uniform vec3 uColorLow;
        uniform float uOpacity;
        uniform vec3 uLightPos;

        varying vec3 vViewPosition;
        varying vec3 vNormal;
        varying float vDistortion;

        void main() {
            vec3 normal = normalize(vNormal);
            if (!gl_FrontFacing) normal = -normal;

            vec3 viewDir = normalize(vViewPosition);
            vec3 lightDir = normalize(uLightPos - vViewPosition);

            // Dieter Rams inspired matte finish (diffuse lighting, no harsh shine)
            float diffuse = max(dot(normal, lightDir), 0.0);
            
            // Soft wrap lighting for fabric feel
            float mixVal = 0.3 + 0.7 * diffuse;
            vec3 albedo = mix(uColorLow, uColorHigh, mixVal);

            // Very subtle rim light instead of glowing fresnel
            float rim = 1.0 - max(dot(viewDir, normal), 0.0);
            rim = smoothstep(0.6, 1.0, rim) * 0.15;
            
            vec3 finalColor = albedo + vec3(rim);

            gl_FragColor = vec4(finalColor, uOpacity);
        }
    `;

    // --- Physics Classes ---

    class Particle {
        constructor(x, y, z) {
            this.x = x; this.y = y; this.z = z;
            this.ox = x; this.oy = y; this.oz = z;
            this.pinned = false;
        }

        update(dt, time) {
            const vx = (this.x - this.ox) * CONFIG.friction;
            const vy = (this.y - this.oy) * CONFIG.friction;
            const vz = (this.z - this.oz) * CONFIG.friction;

            this.ox = this.x;
            this.oy = this.y;
            this.oz = this.z;

            // 1. Smooth Turbulence (Wind)
            const turbX = Math.sin(time * 0.5 + this.y * 0.05) * CONFIG.turbulence;
            const turbZ = Math.cos(time * 0.3 + this.x * 0.05) * CONFIG.turbulence;

            // 2. Chaos / Shredder Force (Jitter)
            let chaosX = 0, chaosY = 0, chaosZ = 0;
            if (CONFIG.chaos > 0.01) {
                const force = CONFIG.chaos * 2.0; 
                chaosX = (Math.random() - 0.5) * force;
                chaosY = (Math.random() - 0.5) * force;
                chaosZ = (Math.random() - 0.5) * force;
            }

            this.x += vx + turbX * dt + chaosX;
            this.y += vy + CONFIG.gravity * dt * dt + chaosY;
            this.z += vz + turbZ * dt + chaosZ;
        }

        reset(x, y, z) {
            this.x = x; this.y = y; this.z = z;
            this.ox = x; this.oy = y; this.oz = z;
        }
    }

    class Constraint {
        constructor(p1, p2, dist) {
            this.p1 = p1;
            this.p2 = p2;
            this.restLength = dist;
            this.active = true;
            this.triangles = []; 
        }

        resolve() {
            if (!this.active) return false;

            const dx = this.p2.x - this.p1.x;
            const dy = this.p2.y - this.p1.y;
            const dz = this.p2.z - this.p1.z;
            const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);

            if (dist > this.restLength * CONFIG.tearStrain) {
                this.active = false;
                return true; 
            }

            const diff = (this.restLength - dist) / dist;
            const scalar = diff * 0.5 * CONFIG.stiffness;

            const offsetX = dx * scalar;
            const offsetY = dy * scalar;
            const offsetZ = dz * scalar;

            this.p1.x -= offsetX;
            this.p1.y -= offsetY;
            this.p1.z -= offsetZ;

            this.p2.x += offsetX;
            this.p2.y += offsetY;
            this.p2.z += offsetZ;

            return false;
        }
    }

    // --- Cloth Entity ---

    class Cloth {
        constructor(scene, startY, resolution) {
            this.particles = [];
            this.constraints = [];
            this.initialIndices = [];
            this.center = new THREE.Vector3();
            this.resolution = resolution;
            
            // Generate unique random base shade (Grayscale)
            this.baseShade = Math.random() * 0.6;
            
            this.geometry = new THREE.BufferGeometry();
            this.initPhysics(startY);
            
            // Black and White Grayscale tones
            const cHigh = new THREE.Color().setHSL(0, 0, this.baseShade + 0.3);
            const cLow = new THREE.Color().setHSL(0, 0, this.baseShade);

            this.uniforms = {
                uColorHigh: { value: cHigh },
                uColorLow: { value: cLow },
                uOpacity: { value: CONFIG.opacity },
                uLightPos: { value: new THREE.Vector3(20, 50, 50) }
            };

            this.material = new THREE.ShaderMaterial({
                uniforms: this.uniforms,
                vertexShader: vertexShader,
                fragmentShader: fragmentShader,
                side: THREE.DoubleSide,
                transparent: true,
                wireframe: CONFIG.wireframe
            });

            this.mesh = new THREE.Mesh(this.geometry, this.material);
            this.mesh.frustumCulled = false;
            scene.add(this.mesh);
        }

        initPhysics(startY) {
            const cols = this.resolution;
            const rows = this.resolution;
            const spacing = CLOTH_SIZE / cols;

            const positions = [];
            const indices = [];

            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const px = (x - cols/2) * spacing;
                    const py = startY + (y - rows/2) * spacing;
                    const pz = 0; // Extremely smooth start
                    
                    this.particles.push(new Particle(px, py, pz));
                    positions.push(px, py, pz);
                }
            }

            const getIdx = (x, y) => y * cols + x;
            const constraintMap = new Map();
            const addLink = (i1, i2) => {
                const p1 = this.particles[i1];
                const p2 = this.particles[i2];
                const dist = Math.sqrt((p1.x-p2.x)**2 + (p1.y-p2.y)**2 + (p1.z-p2.z)**2);
                const c = new Constraint(p1, p2, dist);
                this.constraints.push(c);
                constraintMap.set(`${Math.min(i1,i2)},${Math.max(i1,i2)}`, c);
            };

            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const i = getIdx(x, y);
                    if (x < cols - 1) addLink(i, i + 1);
                    if (y < rows - 1) addLink(i, i + cols);
                    if (x < cols - 1 && y < rows - 1) addLink(i, i + cols + 1);
                }
            }

            for (let y = 0; y < rows - 1; y++) {
                for (let x = 0; x < cols - 1; x++) {
                    const i = getIdx(x, y);
                    const right = i + 1;
                    const bottom = i + cols;
                    const bottomRight = i + cols + 1;

                    const t1_idx = indices.length;
                    indices.push(i, bottom, right);
                    const t2_idx = indices.length;
                    indices.push(bottom, bottomRight, right);

                    const linkTri = (pA, pB, tIdx) => {
                        const key = `${Math.min(pA,pB)},${Math.max(pA,pB)}`;
                        if (constraintMap.has(key)) constraintMap.get(key).triangles.push(tIdx);
                    };

                    linkTri(i, right, t1_idx);
                    linkTri(i, bottom, t1_idx);
                    linkTri(bottom, right, t1_idx);
                    linkTri(bottom, bottomRight, t2_idx);
                    linkTri(right, bottomRight, t2_idx);
                    linkTri(bottom, right, t2_idx);
                }
            }

            this.initialIndices = indices.slice();
            this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            this.geometry.setIndex(indices);
            this.geometry.attributes.position.usage = THREE.DynamicDrawUsage;
        }

        respawn(startY) {
            const cols = this.resolution;
            const rows = this.resolution;
            const spacing = CLOTH_SIZE / cols;
            
            const randomX = (Math.random() - 0.5) * 100;
            const randomZ = (Math.random() - 0.5) * 100;

            let idx = 0;
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const px = (x - cols/2) * spacing + randomX;
                    const py = startY + (y - rows/2) * spacing;
                    const pz = randomZ; // Apply offset, but keep surface completely flat
                    this.particles[idx].reset(px, py, pz);
                    idx++;
                }
            }
            this.constraints.forEach(c => c.active = true);
            this.geometry.setIndex(this.initialIndices.slice());
            this.geometry.index.needsUpdate = true;
        }

        update(dt, time, interactionData) {
            // Update Color based on global tone shift
            let tone = this.baseShade + CONFIG.toneShift;
            tone = Math.max(0, Math.min(1, tone)); // Clamp 0 to 1
            
            this.uniforms.uColorHigh.value.setHSL(0, 0, Math.min(1.0, tone + 0.3));
            this.uniforms.uColorLow.value.setHSL(0, 0, tone);

            if (interactionData.hit && interactionData.cloth === this.mesh) {
                const center = interactionData.point;
                const radiusSq = CONFIG.interactionRadius * CONFIG.interactionRadius;
                for(let p of this.particles) {
                    const dx = p.x - center.x;
                    const dy = p.y - center.y;
                    const dz = p.z - center.z;
                    const distSq = dx*dx + dy*dy + dz*dz;
                    if(distSq < radiusSq) {
                        const dist = Math.sqrt(distSq);
                        const force = (1.0 - dist / CONFIG.interactionRadius) * CONFIG.interactionForce;
                        p.x += (dx / dist) * force;
                        p.y += (dy / dist) * force;
                        p.z += (dz / dist) * force;
                    }
                }
            }

            let totalX = 0, totalY = 0, totalZ = 0;
            for(let p of this.particles) {
                p.update(dt, time);
                totalX += p.x;
                totalY += p.y;
                totalZ += p.z;
            }

            this.center.set(
                totalX / this.particles.length, 
                totalY / this.particles.length, 
                totalZ / this.particles.length
            );

            let torn = false;
            for(let iter=0; iter<2; iter++) {
                for(let c of this.constraints) {
                    if (c.resolve()) {
                        torn = true;
                        const arr = this.geometry.index.array;
                        c.triangles.forEach(t => {
                            arr[t] = 0; arr[t+1] = 0; arr[t+2] = 0;
                        });
                    }
                }
            }
            if (torn) this.geometry.index.needsUpdate = true;

            const pos = this.geometry.attributes.position.array;
            for(let i=0; i<this.particles.length; i++) {
                pos[i*3] = this.particles[i].x;
                pos[i*3+1] = this.particles[i].y;
                pos[i*3+2] = this.particles[i].z;
            }
            this.geometry.attributes.position.needsUpdate = true;
            this.geometry.computeVertexNormals();

            if (this.center.y < -120) {
                this.respawn(120);
            }
        }
    }

    // --- Main App ---

    class ClothApp {
        constructor() {
            this.container = document.getElementById('canvas-container');
            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.cloths = [];
            this.mouse = new THREE.Vector2(999, 999);
            this.isDragging = false;
            
            this.initThree();
            this.initSimulation();
            this.initInteraction();
            this.initSliders();
            
            this.animate();
        }

        initThree() {
            this.scene = new THREE.Scene();
            // Light gray/off-white background characteristic of Rams design
            // this.scene.background = new THREE.Color(0x000000); // Disabled for transparency in Framer
            this.scene.fog = new THREE.FogExp2(0x000000, 0.008);

            this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 1000);
            this.camera.position.set(0, 0, 150); 

            this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            this.renderer.setSize(this.width, this.height);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            this.container.appendChild(this.renderer.domElement);

            this.controls = new OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.autoRotate = true;
            this.controls.autoRotateSpeed = 0.5;

            // Soft, bright, neutral lighting
            const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
            dirLight.position.set(50, 80, 100);
            this.scene.add(dirLight);
            this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
        }

        initSimulation() {
             // Clean up existing cloths
            if (this.cloths.length > 0) {
                this.cloths.forEach(c => {
                    this.scene.remove(c.mesh);
                    if (c.geometry) c.geometry.dispose();
                    if (c.material) c.material.dispose();
                });
                this.cloths = [];
            }

            for(let i=0; i<CLOTH_COUNT; i++) {
                const yPos = (Math.random() * 200) - 50;
                const cloth = new Cloth(this.scene, yPos, CONFIG.resolution);
                cloth.respawn(yPos);
                this.cloths.push(cloth);
            }
        }

        initInteraction() {
            this.raycaster = new THREE.Raycaster();

            const onMouseMove = (e) => {
                this.mouse.x = (e.clientX / this.width) * 2 - 1;
                this.mouse.y = -(e.clientY / this.height) * 2 + 1;
            };

            const onMouseDown = () => {
                // Raycast to check if we clicked a cloth
                this.raycaster.setFromCamera(this.mouse, this.camera);
                const meshes = this.cloths.map(c => c.mesh);
                const intersects = this.raycaster.intersectObjects(meshes);

                if (intersects.length > 0) {
                    this.isDragging = true;
                    this.controls.enabled = false; // Disable orbit to allow tearing without rotating
                }
            };

            const onMouseUp = () => {
                this.isDragging = false;
                this.controls.enabled = true; // Re-enable orbit
            };

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mousedown', onMouseDown);
            window.addEventListener('mouseup', onMouseUp);
            
            const resizeObserver = new ResizeObserver(entries => {
                for (let entry of entries) {
                    const { width, height } = entry.contentRect;
                    if (width > 0 && height > 0) {
                        this.width = width;
                        this.height = height;
                        this.camera.aspect = this.width / this.height;
                        this.camera.updateProjectionMatrix();
                        this.renderer.setSize(this.width, this.height);
                    }
                }
            });
            resizeObserver.observe(this.container);
        }

        initSliders() {
            // Helper function for slider logic
            const setupSlider = (sliderId, valId, callback) => {
                const slider = document.getElementById(sliderId);
                const valDisplay = document.getElementById(valId);
                
                slider.addEventListener('input', (e) => {
                    const value = parseFloat(e.target.value);
                    callback(value);
                    valDisplay.innerText = value.toFixed(2);
                });
            };

            // 1. Wind (Turbulence) Slider
            setupSlider('slider-turb', 'val-turb', (val) => {
                CONFIG.turbulence = val;
            });

            // 2. Tone Shift Slider
            setupSlider('slider-color', 'val-color', (val) => {
                CONFIG.toneShift = val;
            });

            // 3. Shredder (Chaos) Slider
            setupSlider('slider-tear', 'val-tear', (val) => {
                CONFIG.chaos = val;
            });

            // 4. Reset Button Action
            const resetBtn = document.getElementById('btn-reset');
            resetBtn.addEventListener('click', () => {
                CONFIG.reset();
            });
        }

        animate() {
            requestAnimationFrame(() => this.animate());
            
            const time = performance.now() * 0.001;
            const physicsDt = 0.016; 

            // Raycast (From Mouse Position)
            this.raycaster.setFromCamera(this.mouse, this.camera);
            const meshes = this.cloths.map(c => c.mesh);
            const intersects = this.raycaster.intersectObjects(meshes);
            
            let interactionData = { hit: false };
            // Only trigger tear interaction if dragging AND hitting something
            if (this.isDragging && intersects.length > 0) {
                interactionData = {
                    hit: true,
                    cloth: intersects[0].object,
                    point: intersects[0].point
                };
            }

            // Update Cloths
            for(let cloth of this.cloths) {
                cloth.update(physicsDt, time, interactionData);
            }

            this.controls.update();
            this.renderer.render(this.scene, this.camera);
        }
    }

    new ClothApp();


