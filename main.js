import * as THREE from 'three';
import { PlayerController } from './playerController.js';
import { buildEnvironment } from './environment.js'; // Importando o cenário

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
        this.gameStarted = false; // Trava inicial para o Lobby
        this.gameState = 0; // 0: WALKING, 1: AIMING, 2: WAITING, 3: BITE, 4: BATTLE
        this.keys = {};
        
        // Câmera
        this.camRadius = 15;
        this.camTheta = 0;
        this.camPhi = Math.PI / 3;
        this.isRMBDown = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;

        // Variáveis do Minigame (Estilo Fisch)
        this.isReeling = false;
        this.barPosition = 50;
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

        // --- GERAÇÃO DO CENÁRIO ---
        // (Isso substitui o código antigo da água e da ilha)
        buildEnvironment(this.scene);

        // Jogador
        this.player = new PlayerController(this);

        this.setupInputs();
        this.setupLobby();

        // Inicia o Loop
        this.gameLoop();
    }

    setupLobby() {
        // Lógica do botão Jogar
        const lobbyUI = document.getElementById('lobby-ui');
        const btnPlay = document.getElementById('btn-play');
        
        if (btnPlay && lobbyUI) {
            btnPlay.addEventListener('click', () => {
                lobbyUI.style.opacity = '0'; // Começa a ficar transparente
                setTimeout(() => {
                    lobbyUI.style.display = 'none'; // Some de vez
                    this.gameStarted = true; // Libera os controles!
                }, 500); 
            });
        }
    }

    setupInputs() {
        // Teclado
        window.addEventListener('keydown', (e) => {
            if (!this.gameStarted) return; // Ignora se estiver no lobby
            this.keys[e.key.toLowerCase()] = true;
        });
        
        window.addEventListener('keyup', (e) => {
            if (!this.gameStarted) return;
            this.keys[e.key.toLowerCase()] = false;
        });

        // Impede o menu de contexto de aparecer ao clicar com o botão direito
        window.addEventListener('contextmenu', e => e.preventDefault());

        // Mouse (Câmera e Pesca)
        window.addEventListener('mousedown', (e) => {
            if (!this.gameStarted) return; // Ignora cliques no lobby

            if (e.button === 2) { // Botão Direito = Girar Câmera
                this.isRMBDown = true;
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
            }
            if (e.button === 0) { // Botão Esquerdo = Ações da Pesca / Controlar a Barra
                this.isReeling = true;
                this.handleLeftClick();
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (!this.gameStarted) return;

            if (this.isRMBDown) {
                const deltaX = e.clientX - this.lastMouseX;
                const deltaY = e.clientY - this.lastMouseY;
                this.camTheta -= deltaX * 0.005;
                this.camPhi -= deltaY * 0.005;
                // Limita a câmera
                this.camPhi = Math.max(0.1, Math.min(Math.PI / 2 - 0.05, this.camPhi));
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
            }
        });

        window.addEventListener('mouseup', (e) => {
            if (!this.gameStarted) return;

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
            this.player.castBobber(50); 
            
            // Simula um peixe mordendo a isca depois de 3 segundos
            setTimeout(() => {
                if (this.gameState === 2) {
                    this.gameState = 3; 
                    
                    // FEEDBACK VISUAL: Avisa na tela que mordeu!
                    const alertText = document.getElementById('alert-text');
                    if(alertText) alertText.style.display = 'block';
                }
            }, 3000);
            
        } else if (this.gameState === 3) {
            // Fisgou o peixe! Começa a batalha
            this.gameState = 4;
            this.barPosition = 50; // Começa no meio (50%)
            this.fishPosition = 50;
            this.catchProgress = 30;
            
            // Tira o letreiro de alerta e mostra a UI de pesca
            const alertText = document.getElementById('alert-text');
            if(alertText) alertText.style.display = 'none';
            
            const ui = document.getElementById('fishing-ui');
            if (ui) ui.style.display = 'flex';
        }
    }

    updateMinigame() {
        if (this.gameState !== 4) return;

        // --- FÍSICA ESTILO "FISCH" ---
        // Segurou o clique? Vai pra direita. Soltou? Vai pra esquerda. Sem gravidade!
        if (this.isReeling) {
            this.barPosition += 1.2; 
        } else {
            this.barPosition -= 1.2; 
        }
        
        // Impede que a barra saia da tela
        this.barPosition = Math.max(0, Math.min(100, this.barPosition));

        // IA do peixe movendo para os lados
        if (Math.random() < 0.03) { 
            this.fishTarget = Math.random() * 100; 
        }
        // Nado suave do peixe
        this.fishPosition += (this.fishTarget - this.fishPosition) * 0.06; 

        // --- SISTEMA DE CAPTURA ---
        // A largura da nossa barra visual é mais ou menos 16% da tela (margem de 8 para cada lado)
        const isCatching = Math.abs(this.fishPosition - this.barPosition) < 12;

        if (isCatching) {
            this.catchProgress += 0.35; // Progresso sobe
        } else {
            this.catchProgress -= 0.15; // Peixe escapando
        }

        // Limita o progresso entre 0 e 100
        this.catchProgress = Math.max(0, Math.min(100, this.catchProgress));

        // --- ATUALIZA O VISUAL (FEEDBACK) ---
        const playerBar = document.getElementById('player-bar');
        const fishInd = document.getElementById('fish-indicator');
        const progFill = document.getElementById('progress-fill');

        if (playerBar) {
            playerBar.style.left = `${this.barPosition}%`;
            
            // FEEDBACK: A barra brilha de branco quando o peixe tá dentro, e fica opaca quando tá fora!
            if (isCatching) {
                playerBar.style.backgroundColor = 'rgba(255, 255, 255, 0.9)';
                playerBar.style.boxShadow = '0 0 10px #fff';
            } else {
                playerBar.style.backgroundColor = 'rgba(255, 255, 255, 0.3)';
                playerBar.style.boxShadow = 'none';
            }
        }
        
        if (fishInd) {
            fishInd.style.left = `${this.fishPosition}%`;
        }
        
        if (progFill) {
            progFill.style.width = `${this.catchProgress}%`;
            // Muda a cor da barra dependendo de quão perto está de pegar
            if (this.catchProgress < 30) progFill.style.backgroundColor = '#e74c3c'; // Vermelho
            else if (this.catchProgress < 70) progFill.style.backgroundColor = '#f1c40f'; // Amarelo
            else progFill.style.backgroundColor = '#2ecc71'; // Verde
        }

        // --- VITÓRIA / DERROTA ---
        const ui = document.getElementById('fishing-ui');
        
        if (this.catchProgress >= 100) {
            this.player.retrieveBobber();
            this.player.showVictoryFish(); // Animação do peixe na mão
            this.gameState = 0; // Volta a andar
            if (ui) ui.style.display = 'none'; // Esconde a UI
            
        } else if (this.catchProgress <= 0) {
            this.player.retrieveBobber();
            this.gameState = 0; // Volta a andar
            if (ui) ui.style.display = 'none'; // Esconde a UI
        }
    }

    updateCamera() {
        // Câmera orbital focada no jogador
        const target = this.player.playerGroup.position;
        const x = target.x + this.camRadius * Math.sin(this.camPhi) * Math.sin(this.camTheta);
        const y = target.y + this.camRadius * Math.cos(this.camPhi);
        const z = target.z + this.camRadius * Math.sin(this.camPhi) * Math.cos(this.camTheta);
        
        this.camera.position.set(x, y, z);
        this.camera.lookAt(target);
    }

    gameLoop() {
        requestAnimationFrame(() => this.gameLoop());

        // Só atualiza o jogador se o jogo começou
        if (this.gameStarted) {
            this.player.update(this.keys, this.gameState);
            this.updateMinigame();
        }
        
        this.updateCamera();

        this.renderer.render(this.scene, this.camera);
    }
}

// Inicia o jogo
const game = new Game();