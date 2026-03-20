import * as THREE from 'three';

export class SceneManager {
    constructor(container) {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB); // Céu Azul
        this.scene.fog = new THREE.Fog(0x87CEEB, 10, 100);

        const aspect = window.innerWidth / window.innerHeight;
        this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);
        this.camera.position.set(0, 8, 18);
        this.camera.lookAt(0, 0, 0);

        this.renderer = new THREE.WebGLRenderer({ antialias: false });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.BasicShadowMap;

        container.appendChild(this.renderer.domElement);

        this.setupEnvironment();

        window.addEventListener('resize', () => this.onWindowResize());
    }

    setupEnvironment() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambientLight);

        const sunLight = new THREE.DirectionalLight(0xffffff, 1.0);
        sunLight.position.set(5, 15, 10);
        sunLight.castShadow = true;
        sunLight.shadow.camera.left = -15;
        sunLight.shadow.camera.right = 15;
        sunLight.shadow.camera.top = 15;
        sunLight.shadow.camera.bottom = -15;
        this.scene.add(sunLight);

        const waterGeo = new THREE.PlaneGeometry(300, 300);
        const waterMat = new THREE.MeshStandardMaterial({ color: 0x1e3799, roughness: 0.2, metalness: 0.1, flatShading: true });
        this.water = new THREE.Mesh(waterGeo, waterMat);
        this.water.rotation.x = -Math.PI / 2;
        this.water.position.y = -1;
        this.water.receiveShadow = true;
        this.scene.add(this.water);

        const islandGeo = new THREE.CylinderGeometry(15, 16, 2, 12);
        const islandMat = new THREE.MeshStandardMaterial({ color: 0x27ae60 });
        this.island = new THREE.Mesh(islandGeo, islandMat);
        this.island.receiveShadow = true;
        this.island.castShadow = true;
        this.scene.add(this.island);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}