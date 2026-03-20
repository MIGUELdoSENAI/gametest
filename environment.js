import * as THREE from 'three';

export function buildEnvironment(scene) {
    // 1. Água (Movida pra cá)
    const waterGeo = new THREE.PlaneGeometry(200, 200);
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x2980b9, transparent: true, opacity: 0.8 });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.5;
    water.receiveShadow = true;
    scene.add(water);

    // 2. Ilha Principal
    const islandGeo = new THREE.CylinderGeometry(15, 15, 2, 32);
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71 });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.receiveShadow = true;
    scene.add(island);

    // 3. Píer de Madeira
    const pierGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });

    // Passarela principal do píer
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 10), woodMat);
    deck.position.set(0, 1.25, 15); // Posicionado na borda Sul da ilha, entrando na água
    deck.receiveShadow = true;
    deck.castShadow = true;
    pierGroup.add(deck);

    // Pilares que sustentam o píer na água
    const pillarGeo = new THREE.CylinderGeometry(0.3, 0.3, 4);
    const pillarPositions = [
        [-1.5, -0.5, 11], [1.5, -0.5, 11],
        [-1.5, -0.5, 19], [1.5, -0.5, 19]
    ];
    
    pillarPositions.forEach(pos => {
        const pillar = new THREE.Mesh(pillarGeo, woodMat);
        pillar.position.set(...pos);
        pillar.castShadow = true;
        pierGroup.add(pillar);
    });
    scene.add(pierGroup);

    // 4. Árvores Simples (Low Poly)
    function createTree(x, z) {
        const tree = new THREE.Group();
        
        // Tronco
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 3), woodMat);
        trunk.position.y = 2.5;
        trunk.castShadow = true;
        tree.add(trunk);

        // Folhas (Um dodecaedro para dar aquele estilo de bloquinho/low poly)
        const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(2), new THREE.MeshStandardMaterial({ color: 0x27ae60 }));
        leaves.position.y = 4.5;
        leaves.castShadow = true;
        tree.add(leaves);

        tree.position.set(x, 0, z);
        scene.add(tree);
    }

    // Espalhando umas árvores pelo cenário
    createTree(-8, -5);
    createTree(7, -8);
    createTree(-5, 6);

    // 5. Algumas Pedras
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7f8c8d });
    function createRock(x, z, scale) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1), rockMat);
        rock.position.set(x, 1, z);
        rock.scale.set(scale, scale * 0.8, scale); // Dá uma achatada na pedra
        rock.castShadow = true;
        scene.add(rock);
    }

    createRock(10, 4, 1.5);
    createRock(-11, 2, 1);
    createRock(8, 9, 2);
}