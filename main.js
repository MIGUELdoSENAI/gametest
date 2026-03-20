import * as THREE from 'three';
import { PlayerController } from './playerController.js';

export class Game {
    constructor() {
        // --- CONFIGURAÇÕES BÁSICAS THREE.JS ---
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87ceeb); // Céu azul
        
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        document.body.appendChild(this.renderer.domElement);

        // --- VARIÁVEIS DO JOGO ---
        this.gameState = 0; // 0: WALKING, 1: AIMING, 2: WAITING, 3: BITE, 4: BATTLE
        this.keys = {};
        
        // Câmera
        this.camRadius = 15;
        this.camTheta = 0;
        this.camPhi = Math.PI / 3;
        this.isRMBDown = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;

        // Minigame
        this.isReeling = false;
        this.barPosition = 50;
        this.barVelocity = 0;
        this.fishPosition = 50;
        this.fishTarget = 50;
        this.catchProgress = 30;

        this.init();
    }

    init() {
        // Luzes
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(10, 20, 10);
        dirLight.castShadow = true;
        this.scene.add(dirLight);

        // Ilha e Água
        const islandGeo = new THREE.CylinderGeometry(15, 15, 2, 32);
        const islandMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71 });
        const island = new THREE.Mesh(islandGeo, islandMat);
        island.receiveShadow = true;
        this.scene.add(island);

        const waterGeo = new THREE.PlaneGeometry(200, 200);
        const waterMat = new THREE.MeshStandardMaterial({ color: 0x2980b9, transparent: true, opacity: 0.8 });
        const water = new THREE.Mesh(waterGeo, waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.y = -0.5;
        this.scene.add(water);

        // Jogador
        this.player = new PlayerController(this);

        this.setupInputs();

        // Inicia o Loop
        this.gameLoop();
    }

    setupInputs() {
        // Teclado
        window.addEventListener('keydown', (e) => this.keys[e.key.toLowerCase()] = true);
        window.addEventListener('keyup', (e) => this.keys[e.key.toLowerCase()] = false);

        // Impede o menu de contexto de aparecer ao clicar com o botão direito
        window.addEventListener('contextmenu', e => e.preventDefault());

        // Mouse (Câmera e Pesca)
        window.addEventListener('mousedown', (e) => {
            if (e.button === 2) { // Botão Direito = Girar Câmera
                this.isRMBDown = true;
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
            }
            if (e.button === 0) { // Botão Esquerdo = Ações da Pesca
                this.isReeling = true;
                this.handleLeftClick();
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (this.isRMBDown) {
                const deltaX = e.clientX - this.lastMouseX;
                const deltaY = e.clientY - this.lastMouseY;
                this.camTheta -= deltaX * 0.005;
                this.camPhi -= deltaY * 0.005;
                // Limita a câmera para não bugar embaixo do chão ou dar pirueta
                this.camPhi = Math.max(0.1, Math.min(Math.PI / 2 - 0.05, this.camPhi));
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
            }
        });

        window.addEventListener('mouseup', (e) => {
            if (e.button === 2) this.isRMBDown = false;
            if (e.button === 0) this.isReeling = false;
        });

        // Ajusta a tela se a janela mudar de tamanho
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    handleLeftClick() {
        if (this.gameState === 0) {
            // Se estiver andando, muda para a mira
            this.gameState = 1; 
        } else if (this.gameState === 1) {
            // Arremessa a linha
            this.gameState = 2;
            this.player.castBobber(50); // Força do arremesso
            
            // Simula um peixe mordendo a isca depois de 3 segundos
            setTimeout(() => {
                if (this.gameState === 2) {
                    this.gameState = 3; // BITE!
                    console.log("O peixe mordeu! Clique rápido!");
                }
            }, 3000);
            
        } else if (this.gameState === 3) {
            // Fisgou o peixe! Começa a batalha
            this.gameState = 4;
            this.barPosition = 50;
            this.fishPosition = 50;
            this.catchProgress = 30;
            console.log("Batalha começou!");
        }
    }

    updateMinigame() {
        if (this.gameState !== 4) return;

        // --- FÍSICA DA BARRA (MOMENTUM) ---
        if (this.isReeling) {
            this.barVelocity += 0.8; // Puxa pra cima
        } else {
            this.barVelocity -= 0.8; // Gravidade
        }
        this.barVelocity *= 0.85; // Atrito para deslize suave
        this.barPosition += this.barVelocity;

        // Limites da barra
        if (this.barPosition < 0) { this.barPosition = 0; this.barVelocity = 0; }
        if (this.barPosition > 100) { this.barPosition = 100; this.barVelocity = 0; }

        // --- IA DO PEIXE (SUAVIZADO) ---
        if (Math.random() < 0.02) { 
            this.fishTarget = Math.random() * 100; // Decide novo destino
        }
        // Nada suavemente até o destino em vez de teleportar
        this.fishPosition += (this.fishTarget - this.fishPosition) * 0.05; 

        // --- PROGRESSO ---
        // Se o peixe estiver perto da barra (margem de erro de 15 pontos)
        if (Math.abs(this.fishPosition - this.barPosition) < 15) {
            this.catchProgress += 0.3; // Enchendo a barra verde
        } else {
            this.catchProgress -= 0.1; // Perdendo o peixe
        }

        this.catchProgress = Math.max(0, Math.min(100, this.catchProgress));

        // Aqui você pode mandar esses valores (barPosition, fishPosition, catchProgress) 
        // para o seu HTML se você tiver desenhado a barrinha lá!
        // console.log(`Barra: ${this.barPosition.toFixed()} | Peixe: ${this.fishPosition.toFixed()} | Progresso: ${this.catchProgress.toFixed()}`);

        // Vitória ou Derrota
        if (this.catchProgress >= 100) {
            console.log("VOCÊ PEGOU O PEIXE!");
            this.player.retrieveBobber();
            this.player.showVictoryFish();
            this.gameState = 0;
        } else if (this.catchProgress <= 0) {
            console.log("O peixe escapou...");
            this.player.retrieveBobber();
            this.gameState = 0;
        }
    }

    updateCamera() {
        const target = this.player.playerGroup.position;
        const x = target.x + this.camRadius * Math.sin(this.camPhi) * Math.sin(this.camTheta);
        const y = target.y + this.camRadius * Math.cos(this.camPhi);
        const z = target.z + this.camRadius * Math.sin(this.camPhi) * Math.cos(this.camTheta);
        
        this.camera.position.set(x, y, z);
        this.camera.lookAt(target);
    }

    gameLoop() {
        requestAnimationFrame(() => this.gameLoop());

        this.player.update(this.keys, this.gameState);
        this.updateMinigame();
        this.updateCamera();

        this.renderer.render(this.scene, this.camera);
    }
}

// Inicia o jogo
const game = new Game();