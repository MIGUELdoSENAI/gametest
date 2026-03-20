export class FishingLogic {
    constructor(ui) {
        this.ui = ui;
        this.power = 0;
        this.powerDir = 1;
        
        // Variáveis novas do Minigame
        this.barWidth = 25; // A barra verde ocupa 25% do espaço
        this.fishWidth = 5; // O peixe ocupa 5%
        this.fishPosition = 50;
        this.barPosition = 50;
        this.progress = 20; 
        this.barVelocity = 0;
        
        this.fishTimer = 0;
        this.fishSpeed = 0.05;
    }

    updateAiming() {
        this.power += 2 * this.powerDir;
        if (this.power >= 100 || this.power <= 0) this.powerDir *= -1;
        this.ui.powerBar.style.height = `${this.power}%`;
    }

    startMinigame() {
        this.ui.minigame.classList.remove('hidden');
        this.fishPosition = 50;
        this.barPosition = 50;
        this.progress = 20;
        this.barVelocity = 0;
        this.updateUI();
    }

    hideUI() {
        this.ui.minigame.classList.add('hidden');
        this.ui.powerContainer.classList.add('hidden');
    }

    updateMinigame(isPulling) {
        // IA Errática do Peixe
        this.fishTimer--;
        if (this.fishTimer <= 0) {
            this.fishTimer = Math.random() * 40 + 20; // Muda de ideia a cada 20-60 frames
            this.fishTarget = Math.random() * (100 - this.fishWidth); // Novo alvo
            this.fishSpeed = Math.random() * 0.08 + 0.02; // As vezes é lento, as vezes dá um "puxão"
        }
        
        if (this.fishTarget !== undefined) {
            this.fishPosition += (this.fishTarget - this.fishPosition) * this.fishSpeed;
        }

        // Física da Barra Verde (Inércia e Gravidade)
        if (isPulling) {
            this.barVelocity += 0.8; // Puxando
        } else {
            this.barVelocity -= 0.8; // Soltando (Gravidade para a esquerda)
        }
        
        this.barVelocity *= 0.8; // Atrito da água (suaviza o movimento)
        this.barPosition += this.barVelocity;
        
        // Colisões com as bordas
        if (this.barPosition < 0) { 
            this.barPosition = 0; 
            this.barVelocity = 0; 
        }
        if (this.barPosition > 100 - this.barWidth) { 
            this.barPosition = 100 - this.barWidth; 
            this.barVelocity = 0; 
        }

        // Checagem de Colisão: O centro do peixe está dentro da barra verde?
        const fishCenter = this.fishPosition + (this.fishWidth / 2);
        const isInside = fishCenter >= this.barPosition && fishCenter <= (this.barPosition + this.barWidth);

        if (isInside) {
            this.progress += 0.25; // Ganha progresso rápido
            this.ui.mgProgressBar.style.backgroundColor = '#2ecc71';
            this.ui.minigame.children[0].children[0].style.borderColor = '#2ecc71';
            this.ui.minigame.children[0].children[0].style.backgroundColor = 'rgba(46, 204, 113, 0.5)';
        } else {
            this.progress -= 0.15; // Perde progresso mais devagar
            this.ui.mgProgressBar.style.backgroundColor = '#e74c3c';
            this.ui.minigame.children[0].children[0].style.borderColor = '#e74c3c';
            this.ui.minigame.children[0].children[0].style.backgroundColor = 'rgba(231, 76, 60, 0.4)'; // Fica vermelho quando fora
        }

        if (this.progress > 100) this.progress = 100;
        if (this.progress < 0) this.progress = 0;

        this.updateUI();

        if (this.progress >= 100) return 'caught';
        if (this.progress <= 0) return 'lost';
        
        return 'playing';
    }

    updateUI() {
        const barElement = this.ui.minigame.children[0].children[0];
        const fishElement = this.ui.minigame.children[0].children[1];
        
        barElement.style.width = `${this.barWidth}%`;
        barElement.style.left = `${this.barPosition}%`;
        
        fishElement.style.left = `${this.fishPosition}%`;
        this.ui.mgProgressBar.style.width = `${this.progress}%`;
    }
}