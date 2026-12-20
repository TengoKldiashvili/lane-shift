import { useState, useRef, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sky, Box } from '@react-three/drei';
import * as THREE from 'three';

// --- 1. ხის მოდელი (გეომეტრიული) ---
function TreeModel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* ხის შტამბი */}
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.5, 3]} />
        <meshStandardMaterial color="#3b2818" roughness={1} />
      </mesh>
      {/* ფოთლები */}
      <mesh position={[0, 4, 0]} castShadow>
        <coneGeometry args={[2, 4, 7]} />
        <meshStandardMaterial color="#2d4c1e" roughness={0.8} />
      </mesh>
    </group>
  );
}

// --- 2. უნივერსალური მანქანის კომპონენტი ბორბლების ანიმაციით ---
function CarModel({ position, rotation, isPlaying }: { position: [number, number, number], rotation: [number, number, number], isPlaying: boolean }) {
  const wheels=useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (isPlaying) wheels.current?.children.forEach(wheel => { wheel.rotation.z -= delta*15; });
  });
  return <group position={position} rotation={rotation}>
    <Box args={[3.4,0.6,1.55]} position={[0,0.54,0]} castShadow>
      <meshStandardMaterial color={rotation[1]>Math.PI?'#00bbc6':'#fa634b'} />
    </Box>
    <Box args={[1.75,0.54,1.36]} position={[0,1.08,0]} castShadow>
      <meshStandardMaterial color="#24384e" />
    </Box>
    <group ref={wheels}>
      {[-1,1].flatMap(x=>[-.78,.78].map(z=>
        <group key={x+':'+z} position={[x,.34,z]}>
          <mesh rotation={[Math.PI/2,0,0]}>
            <cylinderGeometry args={[.34,.34,.22,16]} />
            <meshStandardMaterial color="#171c21" />
          </mesh>
        </group>
      ))}
    </group>
  </group>;
}

const LANES = [-6.25, -3.75, -1.25, 1.25, 3.75, 6.25];

interface GameObject {
  id: number;
  x: number;
  z: number;
  speed?: number;
}

const GameScene = ({ gameState, onGameOver, updateScore }: { gameState: string, onGameOver: () => void, updateScore: () => void }) => {
  const playerRef = useRef<THREE.Group>(null!);
  const [obstacles, setObstacles] = useState<GameObject[]>([]);
  
  // ხეების საწყისი გენერაცია
  const [trees, setTrees] = useState<GameObject[]>(() => {
    const initialTrees = [];
    for (let i = 0; i < 15; i++) {
      initialTrees.push({
        id: Math.random(),
        x: Math.random() > 0.5 ? 12 : -12, // გზის მარჯვნივ ან მარცხნივ
        z: -i * 10,
      });
    }
    return initialTrees;
  });

  const currentLaneIndex = useRef(0);
  const playerX = useRef(LANES[0]);
  const speedRef = useRef(0.4); 

  // კლავიატურის კონტროლი
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return; // თუ თამაში გაყინულია, კლავიატურა არ მუშაობს
      if ((e.key === 'ArrowLeft' || e.key === 'a') && currentLaneIndex.current > 0) {
        currentLaneIndex.current -= 1;
        playerX.current = LANES[currentLaneIndex.current];
      }
      if ((e.key === 'ArrowRight' || e.key === 'd') && currentLaneIndex.current < 5) {
        currentLaneIndex.current += 1;
        playerX.current = LANES[currentLaneIndex.current];
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  useFrame((_state, delta) => {
    // 🛑 [მთავარი ტრიუკი]: თუ თამაში წავაგეთ, აქედან წყდება კოდის გაგრძელება და ყველაფერი იყინება!
    if (gameState !== 'playing') return;

    // მოთამაშის მოძრაობა
    if (playerRef.current) {
      playerRef.current.position.x = THREE.MathUtils.lerp(playerRef.current.position.x, playerX.current, 0.2);
    }

    // ხეების მოძრაობა (ჩვენსკენ მოდიან)
    setTrees((prev) => {
      return prev.map((tree) => {
        let newZ = tree.z + (speedRef.current * delta * 60);
        if (newZ > 10) newZ = -140; // თუ ჩაგვცდა, ისევ უკან ვაბრუნებთ (უსასრულო ტყე)
        return { ...tree, z: newZ };
      });
    });

    // მტრების გენერაცია
    if (Math.random() < 0.06) {
      const randomLane = LANES[Math.floor(Math.random() * LANES.length)];
      setObstacles((prev) => {
        const isOccupied = prev.some((obs) => obs.x === randomLane && obs.z < -50);
        if (isOccupied) return prev; 
        return [...prev, { id: Date.now(), x: randomLane, z: -100, speed: speedRef.current + Math.random() * 0.2 }];
      });
    }

    // დაბრკოლებების მოძრაობა და შეჯახება
    setObstacles((prev) => {
      const activeObstacles = prev.map((obs) => ({ ...obs, z: obs.z + obs.speed! * (delta * 60) }));
      
      const hit = activeObstacles.some(
        (obs) => Math.abs(obs.z - 0) < 2.0 && Math.abs(obs.x - playerRef.current.position.x) < 1.2
      );

      if (hit) onGameOver();

      const passedObstacles = activeObstacles.filter((obs) => obs.z > 5);
      if (passedObstacles.length > 0) updateScore();

      return activeObstacles.filter((obs) => obs.z <= 5);
    });

    speedRef.current += delta * 0.002; 
  });

  const playerRotation: [number, number, number] = [0, (Math.PI / 2) + Math.PI, 0];
  const enemyRotation: [number, number, number] = [0, Math.PI / 2, 0]; 

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 20, 10]} castShadow intensity={2} />
      
      {/* მოთამაშე */}
      <group ref={playerRef} position={[LANES[0], 0, 0]}>
        <Suspense fallback={null}>
           <CarModel position={[0, 0, 0]} rotation={playerRotation} isPlaying={gameState === 'playing'} />
        </Suspense>
      </group>

      {/* გზა */}
      <Box args={[16, 0.1, 150]} position={[0, -0.1, -50]} receiveShadow>
        <meshStandardMaterial color="#2c2c35" roughness={0.9} />
      </Box>

      {/* ბალახი გზის გარშემო */}
      <Box args={[100, 0.05, 150]} position={[0, -0.15, -50]} receiveShadow>
        <meshStandardMaterial color="#1e3315" roughness={1} />
      </Box>

      {/* მტრის მანქანები */}
      {obstacles.map((obs) => (
        <group key={obs.id} position={[obs.x, 0, obs.z]}>
          <Suspense fallback={null}>
             <CarModel position={[0, 0, 0]} rotation={enemyRotation} isPlaying={gameState === 'playing'} />
          </Suspense>
        </group>
      ))}

      {/* ხეები */}
      {trees.map((tree) => (
        <TreeModel key={tree.id} position={[tree.x, 0, tree.z]} />
      ))}
    </>
  );
};

export default function App() {
  // gameState შეიძლება იყოს: 'menu', 'playing', ან 'gameover'
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [score, setScore] = useState(0);

  // როცა თამაშს თავიდან ვიწყებთ, რენდერს ვაიძულებთ სრულიად განახლდეს 'key' პროპის შეცვლით
  const [gameKey, setGameKey] = useState(0);

  const startGame = () => { 
    setScore(0); 
    setGameKey(prev => prev + 1); // არესეტებს 3D სცენას
    setGameState('playing'); 
  };
  
  const gameOver = () => { 
    setGameState('gameover'); 
  };

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative', backgroundColor: '#101015' }}>
      
      {/* ქულების დაფა (ყოველთვის ჩანს) */}
      <div style={{ position: 'absolute', top: 20, left: 20, color: 'white', zIndex: 10, fontFamily: 'sans-serif' }}>
        <h2 style={{ margin: 0, opacity: 0.8, textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Highway Rush</h2>
        <h1 style={{ color: '#00d2ff', margin: 0, fontSize: '3rem', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{score}</h1>
      </div>

      {/* მენიუ / Game Over ეკრანი */}
      {gameState !== 'playing' && (
        <div style={{ 
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', 
          justifyContent: 'center', alignItems: 'center', 
          backgroundColor: gameState === 'gameover' ? 'rgba(255, 0, 0, 0.2)' : 'rgba(0,0,0,0.85)', // გაწითლებული გამჭვირვალე ფონი დაჯახებისას
          backdropFilter: gameState === 'gameover' ? 'blur(4px)' : 'none', // ბლარის ეფექტი
          zIndex: 20, color: 'white', fontFamily: 'sans-serif' 
        }}>
          <h1 style={{ fontSize: '4rem', marginBottom: '10px', color: gameState === 'gameover' ? '#ff4b4b' : 'white', textShadow: '0 4px 10px rgba(0,0,0,0.8)' }}>
            {gameState === 'gameover' ? 'CRASHED!' : 'მზად ხარ?'}
          </h1>
          {gameState === 'gameover' && <p style={{ fontSize: '1.5rem', marginBottom: '20px' }}>შენი ქულა: {score}</p>}
          <button onClick={startGame} style={{ padding: '18px 40px', fontSize: '1.3rem', cursor: 'pointer', backgroundColor: '#00d2ff', border: 'none', borderRadius: '8px', fontWeight: 'bold' }}>
            {gameState === 'gameover' ? 'Play Again' : 'Start Engine'}
          </button>
        </div>
      )}

      <Canvas shadows camera={{ position: [0, 6, 12], fov: 50 }}>
        <Sky sunPosition={[100, 20, 100]} turbidity={0.1} />
        {/* key={gameKey} უზრუნველყოფს, რომ Play Again-ზე ობიექტები თავიდან დაგენერირდეს */}
        {(gameState === 'playing' || gameState === 'gameover') && 
          <GameScene key={gameKey} gameState={gameState} onGameOver={gameOver} updateScore={() => setScore(s => s + 1)} />
        }
      </Canvas>
    </div>
  );
}