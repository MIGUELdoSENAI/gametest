import * as THREE from 'three';

export class PlayerController {
    constructor(sceneManager) {
        this.sceneManager = sceneManager; 
        this.scene = sceneManager.scene;
        this.speed = 0.15;
        
        // --- GRUPOS ---
        this.playerGroup = new THREE.Group(); 
        
        // Corpo
        const bodyGeo = new THREE.BoxGeometry(2, 4, 2);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f });
        this.body = new THREE.Mesh(bodyGeo, bodyMat);
        this.body.position.y = 2;
        this.body.castShadow = true;
        this.playerGroup.add(this.body);

        // Braço/Mão
        const armGeo = new THREE.BoxGeometry(0.5, 0.5, 2);
        const armMat = new THREE.MeshStandardMaterial({ color: 0xe67e22 });
        this.arm = new THREE.Mesh(armGeo, armMat);
        this.arm.position.set(1.2, 2.5, 0); 
        this.playerGroup.add(this.arm);

        // --- VARA DE PESCAR ---
        this.rod = new THREE.Group();
        
        const handleGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.5, 6);
        const handleMat = new THREE.MeshStandardMaterial({ color: 0x8e44ad }); 
        this.handleMesh = new THREE.Mesh(handleGeo, handleMat);
        this.rod.add(this.handleMesh);

        const shaftGeo = new THREE.CylinderGeometry(0.02, 0.15, 6, 6);
        shaftGeo.translate(0, 3, 0); 
        const shaftMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1 });
        this.shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
        this.shaftMesh.position.y = 0.75; 
        this.rod.add(this.shaftMesh);

        this.rodTip = new THREE.Object3D();
        this.rodTip.position.set(0, 6.75, 0);
        this.rod.add(this.rodTip);

        this.arm.add(this.rod);
        this.rod.rotation.x = Math.PI / 2; 

        this.scene.add(this.playerGroup);
        this.playerGroup.position.set(0, 1, 0);

        // --- BOIA E PEIXE ---
        const bobberGeo = new THREE.SphereGeometry(0.4, 6, 4); 
        const bobberMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        this.bobber = new THREE.Mesh(bobberGeo, bobberMat);
        this.bobber.visible = false;
        this.scene.add(this.bobber);

        this.createVictoryFish();

        // --- LINHA DE PESCA ---
        this.linePositions = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
        this.lineCurve = new THREE.CatmullRomCurve3(this.linePositions);
        this.lineGeo = new THREE.TubeGeometry(this.lineCurve, 20, 0.02, 4, false);
        this.lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.lineMesh = new THREE.Mesh(this.lineGeo, this.lineMat);
        this.lineMesh.visible = false;
        this.scene.add(this.lineMesh);

        this.bobberVelocity = new THREE.Vector3();
        this.isBobberCast = false;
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
        this.updateFishingVisualState(currentGameState);

        if (currentGameState === 0) { // WALKING
            // Descobre para onde a câmera está olhando
            const forward = new THREE.Vector3();
            this.sceneManager.camera.getWorldDirection(forward);
            forward.y = 0; 
            forward.normalize();

            // Descobre o vetor da "direita" baseado na câmera
            const right = new THREE.Vector3();
            right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

            const moveDir = new THREE.Vector3();

            // Aplica os controles relativos à câmera
            if (keys['w']) moveDir.add(forward);
            if (keys['s']) moveDir.sub(forward);
            if (keys['a']) moveDir.sub(right);
            if (keys['d']) moveDir.add(right);

            if (moveDir.length() > 0) {
                moveDir.normalize().multiplyScalar(this.speed);
                this.playerGroup.position.add(moveDir);
                
                // Rotaciona o corpo do boneco suavemente para onde ele está andando
                const targetRot = Math.atan2(moveDir.x, moveDir.z);
                this.playerGroup.rotation.y = THREE.MathUtils.lerp(this.playerGroup.rotation.y, targetRot, 0.1);
            }

            // Impede que o jogador saia da ilha
            const dist = this.playerGroup.position.distanceTo(new THREE.Vector3(0, 1, 0));
            if (dist > 14) {
                this.playerGroup.position.normalize().multiplyScalar(14);
                this.playerGroup.position.y = 1;
            }
        }

        // Física da boia caindo na água
        if (this.isBobberCast) {
            this.bobber.position.add(this.bobberVelocity);
            this.bobberVelocity.y -= 0.02; // Gravidade

            // Bateu na água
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
                this.arm.rotation.x = THREE.MathUtils.lerp(this.arm.rotation.x, -Math.PI / 3, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, Math.PI / 1.5, 0.1);
                if(this.lineMesh) this.lineMesh.visible = false;
                break;
            case 1: // AIMING
                this.arm.rotation.x = THREE.MathUtils.lerp(this.arm.rotation.x, -Math.PI / 1.2, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, Math.PI / 2, 0.1);
                if(this.lineMesh) this.lineMesh.visible = false;
                break;
            case 2: // WAITING
            case 3: // BITE
                this.arm.rotation.x = THREE.MathUtils.lerp(this.arm.rotation.x, Math.PI / 6, 0.1);
                this.rod.rotation.x = THREE.MathUtils.lerp(this.rod.rotation.x, -Math.PI / 2.5, 0.1);
                if(this.lineMesh) this.lineMesh.visible = true;
                
                if (state === 3) { // Tremedeira da vara quando morde
                    this.rod.rotation.x += Math.sin(Date.now() * 0.05) * 0.05;
                }
                break;
            case 4: // BATTLE
                this.arm.rotation.x = THREE.MathUtils.lerp(this.arm.rotation.x, -Math.PI / 4, 0.1);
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
        this.lineMesh.geometry.dispose(); 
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
        
        // Arremessa na direção em que o corpo do personagem está apontando
        const dirX = Math.sin(this.body.rotation.y);
        const dirZ = Math.cos(this.body.rotation.y);

        this.bobberVelocity.set(dirX * force * 1.5, force, dirZ * force * 1.5);
    }

    retrieveBobber() {
        this.isBobberCast = false;
        this.bobber.visible = false;
        if(this.lineMesh) this.lineMesh.visible = false;
    }

    showVictoryFish() {
        if(this.victoryFish) this.victoryFish.visible = true;
        this.arm.rotation.x = -Math.PI / 2;
        this.rod.rotation.x = Math.PI / 1.1;
        
        setTimeout(() => {
            if(this.victoryFish) this.victoryFish.visible = false;
        }, 3000);
    }
}