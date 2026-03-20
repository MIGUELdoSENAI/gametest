import * as THREE from 'three';

export class PlayerController {
    constructor(game) {
        this.game = game;
        this.playerGroup = new THREE.Group();
        
        // Posição inicial corrigida! (A ilha é Y=1. Com a perna de 0.6, ele nasce no 1.6 exato)
        this.playerGroup.position.set(0, 1.6, 0); 
        this.game.scene.add(this.playerGroup);

        // --- MATERIAIS DO CORPO ---
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcc99 }); // Pele
        const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f }); // Camisa Amarela
        const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2980b9 }); // Calça Azul

        // Cabeça
        this.head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), skinMat);
        this.head.position.y = 2.2;
        this.playerGroup.add(this.head);

        // Tronco
        this.torso = new THREE.Mesh(new THREE.BoxGeometry(1, 1.2, 0.5), shirtMat);
        this.torso.position.y = 1.2;
        this.playerGroup.add(this.torso);

        // Braço Direito
        this.rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), skinMat);
        this.rightArm.position.set(0.7, 1.2, 0);
        this.rightArm.geometry.translate(0, -0.4, 0); 
        this.playerGroup.add(this.rightArm);

        // Braço Esquerdo
        this.leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), skinMat);
        this.leftArm.position.set(-0.7, 1.2, 0);
        this.leftArm.geometry.translate(0, -0.4, 0);
        this.playerGroup.add(this.leftArm);

        // Perna Direita
        this.rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 0.45), pantsMat);
        this.rightLeg.position.set(0.26, 0.6, 0);
        this.rightLeg.geometry.translate(0, -0.6, 0);
        this.playerGroup.add(this.rightLeg);

        // Perna Esquerda
        this.leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 0.45), pantsMat);
        this.leftLeg.position.set(-0.26, 0.6, 0);
        this.leftLeg.geometry.translate(0, -0.6, 0);
        this.playerGroup.add(this.leftLeg);

        // --- VARA DE PESCA ---
        const rodGeo = new THREE.CylinderGeometry(0.05, 0.02, 3);
        const rodMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
        this.rod = new THREE.Mesh(rodGeo, rodMat);
        this.rod.position.set(0, -0.8, 0.8); 
        this.rod.rotation.x = Math.PI / 3; 
        this.rightArm.add(this.rod); 

        // Ponta da vara
        this.rodTip = new THREE.Object3D();
        this.rodTip.position.set(0, 1.5, 0);
        this.rod.add(this.rodTip);

        // --- BOIA E LINHA ---
        this.bobber = new THREE.Mesh(new THREE.SphereGeometry(0.15), new THREE.MeshStandardMaterial({ color: 0xff0000 }));
        this.game.scene.add(this.bobber);
        this.bobber.visible = false;

        this.linePositions = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
        this.lineMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        this.game.scene.add(this.lineMesh);
        this.lineMesh.visible = false;

        // Variáveis de controle
        this.speed = 0.15; 
        this.bobberVelocity = new THREE.Vector3();
        this.isBobberCast = false;
        this.isCelebrating = false; 
        
        this.createVictoryFish();
    }

    createVictoryFish() {
        this.victoryFish = new THREE.Group();
        
        const fishBodyGeo = new THREE.ConeGeometry(0.5, 2, 6);
        fishBodyGeo.rotateX(Math.PI / 2); 
        const fishBodyMat = new THREE.MeshStandardMaterial({ color: 0x3498db });
        const fishBody = new THREE.Mesh(fishBodyGeo, fishBodyMat);
        this.victoryFish.add(fishBody);
        
        const tailGeo = new THREE.BoxGeometry(0.1, 0.8, 0.8);
        tailGeo.rotateY(Math.PI / 4); 
        const tail = new THREE.Mesh(tailGeo, fishBodyMat);
        tail.position.z = 1;
        this.victoryFish.add(tail);

        this.victoryFish.visible = false;
        this.rodTip.add(this.victoryFish);
        this.victoryFish.position.y = -0.5; 
    }

    update(keys, currentGameState) {
        if (this.isCelebrating) return;

        this.updateFishingVisualState(currentGameState);

        if (currentGameState === 0) { // WALKING
            const forward = new THREE.Vector3();
            this.game.camera.getWorldDirection(forward);
            forward.y = 0; 
            forward.normalize();

            const right = new THREE.Vector3();
            right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

            const moveDir = new THREE.Vector3();

            if (keys['w']) moveDir.add(forward);
            if (keys['s']) moveDir.sub(forward);
            if (keys['a']) moveDir.sub(right);
            if (keys['d']) moveDir.add(right);

            if (moveDir.length() > 0) {
                moveDir.normalize().multiplyScalar(this.speed);

                // ==========================================
                // SISTEMA DE COLISÃO DEFINITIVO
                // ==========================================
                
                // Ignora o jogador, iluminação e a linha da vara na hora de checar colisão
                const collidableObjects = this.game.scene.children.filter(obj => 
                    obj !== this.playerGroup && obj !== this.bobber && obj !== this.lineMesh && obj.type !== 'AmbientLight' && obj.type !== 'DirectionalLight'
                );

                // Como as pernas descem até -0.6 do centro do playerGroup, precisamos dessa base
                const playerFeetY = this.playerGroup.position.y - 0.6; 

                // 1. RAIO DE PAREDE (Lança da altura do peito)
                // Usamos + 1.2 de altura para passar POR CIMA do degrau do píer, mas bater nos troncos das árvores
                const wallRayOrigin = new THREE.Vector3(this.playerGroup.position.x, playerFeetY + 1.2, this.playerGroup.position.z);
                const wallRaycaster = new THREE.Raycaster(wallRayOrigin, moveDir.clone().normalize(), 0, 0.6);
                const wallHits = wallRaycaster.intersectObjects(collidableObjects, true);

                // Se não bateu de cara em uma parede (árvore ou pedra)...
                if (wallHits.length === 0) { 
                    
                    const nextPos = this.playerGroup.position.clone().add(moveDir);

                    // 2. RAIO DE CHÃO (Lança da altura do joelho para baixo)
                    // Usamos + 0.8 para descer o raio. Se bater em algo, é porque tem chão aí.
                    const groundRayOrigin = new THREE.Vector3(nextPos.x, playerFeetY + 0.8, nextPos.z);
                    const groundRaycaster = new THREE.Raycaster(groundRayOrigin, new THREE.Vector3(0, -1, 0), 0, 1.5);
                    const groundHits = groundRaycaster.intersectObjects(collidableObjects, true);

                    if (groundHits.length > 0) {
                        const floorY = groundHits[0].point.y;
                        const stepHeight = floorY - playerFeetY;

                        // Se for um degrau escalável (<= 0.6m) e não for o fundo da água (> -0.2m)
                        if (stepHeight <= 0.6 && floorY > -0.2) {
                            
                            // Aplica o movimento nos eixos X e Z
                            this.playerGroup.position.x = nextPos.x;
                            this.playerGroup.position.z = nextPos.z;
                            
                            // Sobe no píer suavemente. O +0.6 impede o boneco de afundar!
                            this.playerGroup.position.y = THREE.MathUtils.lerp(this.playerGroup.position.y, floorY + 0.6, 0.3);

                            // Vira o corpo
                            const targetRot = Math.atan2(moveDir.x, moveDir.z);
                            this.playerGroup.rotation.y = THREE.MathUtils.lerp(this.playerGroup.rotation.y, targetRot, 0.2);

                            // Caminhada
                            const time = Date.now() * 0.01;
                            this.leftArm.rotation.x = Math.sin(time) * 0.5;
                            this.rightArm.rotation.x = -Math.sin(time) * 0.5;
                            this.leftLeg.rotation.x = -Math.sin(time) * 0.5;
                            this.rightLeg.rotation.x = Math.sin(time) * 0.5;
                        }
                    }
                }
            } else {
                this.leftArm.rotation.x = 0;
                this.leftLeg.rotation.x = 0;
                this.rightLeg.rotation.x = 0;
            }
        }

        if (this.isBobberCast) {
            this.bobber.position.add(this.bobberVelocity);
            this.bobberVelocity.y -= 0.02; 

            if (this.bobber.position.y <= -1) {
                this.bobber.position.y = -1;
                this.bobberVelocity.set(0, 0, 0);
            }
        }

        this.updateFishingLine();
    }

    updateFishingVisualState(state) {
        switch(state) {
            case 0: // WALKING
                this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, Math.PI / 3, 0.1);
                if(this.lineMesh) this.lineMesh.visible = false;
                break;
            case 1: // AIMING
                this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -Math.PI / 1.2, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, Math.PI / 2, 0.1);
                if(this.lineMesh) this.lineMesh.visible = false;
                break;
            case 2: // WAITING
            case 3: // BITE
                this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, Math.PI / 6, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, -Math.PI / 2.5, 0.1);
                if(this.lineMesh) this.lineMesh.visible = true;
                
                if (state === 3) {
                    this.rod.rotation.x += Math.sin(Date.now() * 0.05) * 0.05;
                }
                break;
            case 4: // BATTLE
                this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -Math.PI / 4, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, Math.PI / 3, 0.1);
                if(this.lineMesh) this.lineMesh.visible = true;
                break;
        }
    }

    updateFishingLine() {
        if (!this.lineMesh || !this.lineMesh.visible) return;

        const tipPos = new THREE.Vector3();
        this.rodTip.getWorldPosition(tipPos);
        const bobberPos = this.bobber.position;

        this.linePositions[0].copy(tipPos); 
        this.linePositions[2].copy(bobberPos); 

        const dist = tipPos.distanceTo(bobberPos);
        const midPoint = new THREE.Vector3().lerpVectors(tipPos, bobberPos, 0.5);
        if (dist < 10) midPoint.y -= (10 - dist) * 0.2;

        this.linePositions[1].copy(midPoint);

        this.lineCurve = new THREE.CatmullRomCurve3(this.linePositions);
        
        if (this.lineMesh.geometry) this.lineMesh.geometry.dispose(); 
        this.lineMesh.geometry = new THREE.TubeGeometry(this.lineCurve, 10, 0.03, 4, false);
    }

    castBobber(power) {
        this.isBobberCast = true;
        this.bobber.visible = true;
        this.lineMesh.visible = true;
        
        const tipPos = new THREE.Vector3();
        this.rodTip.getWorldPosition(tipPos);
        this.bobber.position.copy(tipPos);

        const force = 0.2 + (power / 100) * 0.6;
        
        const dirX = Math.sin(this.playerGroup.rotation.y);
        const dirZ = Math.cos(this.playerGroup.rotation.y);

        this.bobberVelocity.set(dirX * force * 1.5, force, dirZ * force * 1.5);
    }

    retrieveBobber() {
        this.isBobberCast = false;
        this.bobber.visible = false;
        if(this.lineMesh) this.lineMesh.visible = false;
    }

    showVictoryFish() {
        this.isCelebrating = true; 
        
        if(this.victoryFish) this.victoryFish.visible = true;
        this.rightArm.rotation.x = -Math.PI / 2; 
        this.rod.rotation.x = Math.PI / 1.1;
        
        setTimeout(() => {
            if(this.victoryFish) this.victoryFish.visible = false;
            this.isCelebrating = false; 
        }, 3000);
    }
}