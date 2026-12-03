import * as THREE from 'three';
import type { BiomeType } from '../data/milestones';
import type { ProceduralTexturePack } from './ProceduralTextures';

export const LANE_WIDTH = 3.0;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH] as const;
export const TRAIN_ROOF_Y = 3.15;
export const CHUNK_LEN = 34;
export const NUM_CHUNKS = 6;

interface BiomePalette {
  sky: THREE.Color;
  fog: THREE.Color;
  ambient: THREE.Color;
  sun: THREE.Color;
  railGlow: THREE.Color;
  starOpacity: number;
  ringOpacity: number;
  buildingsVisible: boolean;
}

const BIOME_PALETTES: Record<BiomeType, BiomePalette> = {
  tehran_day: {
    sky: new THREE.Color(0x52c7ff),
    fog: new THREE.Color(0x9be2ff),
    ambient: new THREE.Color(0xdbeafe),
    sun: new THREE.Color(0xfff7d6),
    railGlow: new THREE.Color(0xfacc15),
    starOpacity: 0.0,
    ringOpacity: 0.0,
    buildingsVisible: true,
  },
  highway_sunset: {
    sky: new THREE.Color(0xfb7185),
    fog: new THREE.Color(0xfdba74),
    ambient: new THREE.Color(0xfed7aa),
    sun: new THREE.Color(0xffedd5),
    railGlow: new THREE.Color(0xf97316),
    starOpacity: 0.15,
    ringOpacity: 0.08,
    buildingsVisible: true,
  },
  sky_rail: {
    sky: new THREE.Color(0x0284c7),
    fog: new THREE.Color(0x7dd3fc),
    ambient: new THREE.Color(0xe0f2fe),
    sun: new THREE.Color(0xffffff),
    railGlow: new THREE.Color(0x38bdf8),
    starOpacity: 0.35,
    ringOpacity: 0.35,
    buildingsVisible: false,
  },
  neon_orbit: {
    sky: new THREE.Color(0x0b1126),
    fog: new THREE.Color(0x1e1b4b),
    ambient: new THREE.Color(0x818cf8),
    sun: new THREE.Color(0x38bdf8),
    railGlow: new THREE.Color(0x22e58b),
    starOpacity: 0.95,
    ringOpacity: 0.65,
    buildingsVisible: false,
  },
  hyper_cosmos: {
    sky: new THREE.Color(0x16072b),
    fog: new THREE.Color(0x3b0764),
    ambient: new THREE.Color(0xc084fc),
    sun: new THREE.Color(0xfef08a),
    railGlow: new THREE.Color(0xe879f9),
    starOpacity: 1.0,
    ringOpacity: 0.95,
    buildingsVisible: false,
  },
  infinite_quantum: {
    sky: new THREE.Color(0x060417),
    fog: new THREE.Color(0x1e1044),
    ambient: new THREE.Color(0xfacc15),
    sun: new THREE.Color(0x38bdf8),
    railGlow: new THREE.Color(0xfacc15),
    starOpacity: 1.0,
    ringOpacity: 1.0,
    buildingsVisible: false,
  },
};

export type ObstacleKind = 'train' | 'train_ramp' | 'bill' | 'hurdle' | 'overhead' | 'corona' | 'meteor';
export type CollectibleKind = 'coin' | 'tea' | 'shield' | 'magnet' | 'turbo';

export interface ActiveObstacle {
  kind: ObstacleKind;
  lane: number; // 0, 1, 2
  x: number;
  y: number;
  z: number;
  length: number;
  width: number;
  height: number;
  hasRamp: boolean;
  rampLen: number;
  movingSpeed: number; // extra oncoming speed for moving trains
  honked: boolean;
  bobSeed: number;
  mesh: THREE.Group;
}

export interface ActiveCollectible {
  kind: CollectibleKind;
  lane: number;
  x: number;
  y: number;
  z: number;
  baseY: number;
  seed: number;
  mesh: THREE.Group;
}

export interface ActiveBarrier {
  label: string;
  z: number;
  smashed: boolean;
  crackedByDollar?: boolean;
  mesh: THREE.Group;
}

interface Particle3D {
  active: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  rotSpd: number;
  life: number;
  maxLife: number;
}

interface TrackChunk {
  group: THREE.Group;
  cityProps: THREE.Group;
  skyRings: THREE.Mesh;
  z: number;
}

export class WorldBuilder {
  public readonly scene: THREE.Scene;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;

  private readonly textures: ProceduralTexturePack;
  private readonly chunks: TrackChunk[] = [];
  private readonly railGlowMat: THREE.MeshBasicMaterial;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly starMat: THREE.PointsMaterial;
  private readonly stars: THREE.Points;
  private readonly skylineGroup = new THREE.Group();
  private readonly planetGroup = new THREE.Group();

  // Shared reusable geometries/materials for zero GC stutter!
  private readonly trainBodyGeo = new THREE.BoxGeometry(2.42, TRAIN_ROOF_Y, 13.5);
  private readonly trainMats: THREE.MeshStandardMaterial[];
  private readonly rampGeo = new THREE.BoxGeometry(2.38, 0.24, Math.hypot(6.0, TRAIN_ROOF_Y));
  private readonly rampMat: THREE.MeshStandardMaterial;
  private readonly billGeo = new THREE.BoxGeometry(1.9, 1.55, 0.28);
  private readonly billMat: THREE.MeshStandardMaterial;
  private readonly hurdleGeo = new THREE.BoxGeometry(2.4, 1.28, 0.35);
  private readonly hurdleMat: THREE.MeshStandardMaterial;
  private readonly overheadBarGeo = new THREE.BoxGeometry(2.6, 1.1, 0.38);
  private readonly overheadBarMat: THREE.MeshStandardMaterial;
  private readonly coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.13, 14);
  private readonly coinMat: THREE.MeshStandardMaterial;

  // Pooled 3D particles
  private readonly particles: Particle3D[] = [];
  private readonly particleRoot = new THREE.Group();
  private particleCursor = 0;

  private curSky = new THREE.Color(0x52c7ff);
  private curFog = new THREE.Color(0x9be2ff);
  private curAmbient = new THREE.Color(0xdbeafe);
  private curSun = new THREE.Color(0xfff7d6);
  private curRail = new THREE.Color(0xfacc15);

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack, highQuality: boolean) {
    this.scene = scene;
    this.textures = textures;

    scene.background = this.curSky.clone();
    scene.fog = new THREE.FogExp2(this.curFog.getHex(), 0.0085);

    // Bright, joyful Subway Surfers lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.15);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7d6, 1.65);
    this.sunLight.position.set(16, 32, 18);
    if (highQuality) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 90;
      const d = 22;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
    }
    scene.add(this.sunLight);

    // Shared materials
    this.railGlowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });

    const trainRoofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.2 });
    const trainSideMat = new THREE.MeshStandardMaterial({ map: textures.trainSide, roughness: 0.35, metalness: 0.15 });
    const trainFrontMat = new THREE.MeshStandardMaterial({ map: textures.trainFront, roughness: 0.3, metalness: 0.15 });
    this.trainMats = [trainSideMat, trainSideMat, trainRoofMat, trainRoofMat, trainFrontMat, trainFrontMat];

    this.rampMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });
    this.billMat = new THREE.MeshStandardMaterial({ map: textures.billObstacle, roughness: 0.4 });
    this.hurdleMat = new THREE.MeshStandardMaterial({ map: textures.hurdleStripe, roughness: 0.4 });
    this.overheadBarMat = new THREE.MeshStandardMaterial({ map: textures.overheadSign, roughness: 0.35 });
    this.coinMat = new THREE.MeshStandardMaterial({
      map: textures.coinFace,
      color: 0xfde047,
      metalness: 0.6,
      roughness: 0.22,
      emissive: 0x854d0e,
      emissiveIntensity: 0.25,
    });

    // Build Starfield for space / sunset eras
    const starPositions = new Float32Array(320 * 3);
    for (let i = 0; i < 320; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 190;
      starPositions[i * 3 + 1] = 12 + Math.random() * 85;
      starPositions[i * 3 + 2] = -20 - Math.random() * 170;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.15, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    this._buildSkylineBackdrop();
    this._buildCosmicPlanet();
    this._buildTrackChunks();
    this._initParticlePool(highQuality ? 150 : 85);
  }

  private _buildSkylineBackdrop(): void {
    // Distant Alborz mountain peaks + stylized Milad Tower silhouette on the horizon!
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const peaks = [
      [-65, 22, -160, 26],
      [-28, 28, -168, 30],
      [12, 34, -172, 34],
      [55, 25, -164, 28],
    ];
    for (const [x, h, z, r] of peaks) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat);
      cone.position.set(x, h / 2 - 2, z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, h * 0.36, 6), snowMat);
      cap.position.set(x, h * 0.82 - 2, z);
      this.skylineGroup.add(cone, cap);
    }

    // Iconic Tehran Milad Tower Silhouette!
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.4 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 42, 8), towerMat);
    shaft.position.set(22, 20, -148);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 5.5, 12), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.5 }));
    pod.position.set(22, 38, -148);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.5, 16, 6), towerMat);
    spire.position.set(22, 48, -148);
    this.skylineGroup.add(shaft, pod, spire);

    this.scene.add(this.skylineGroup);
  }

  private _buildCosmicPlanet(): void {
    // Glowing Saturn-like Mars/Inflation Planet visible in Space & Infinite Eras!
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(14, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, emissiveIntensity: 0.45, roughness: 0.5 })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(18, 26, 36),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = Math.PI * 0.42;
    ring.rotation.y = 0.25;
    this.planetGroup.add(sphere, ring);
    this.planetGroup.position.set(-34, 34, -145);
    this.planetGroup.visible = false;
    this.scene.add(this.planetGroup);
  }

  private _buildTrackChunks(): void {
    const trackGeo = new THREE.PlaneGeometry(11.2, CHUNK_LEN);
    const trackMat = new THREE.MeshStandardMaterial({ map: this.textures.track, roughness: 0.72 });
    const sideWalkGeo = new THREE.BoxGeometry(3.4, 0.5, CHUNK_LEN);
    const sideWalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
    const railStripGeo = new THREE.BoxGeometry(0.18, 0.16, CHUNK_LEN);
    const archPillarGeo = new THREE.BoxGeometry(0.68, 8.8, 0.68);
    const archBeamGeo = new THREE.BoxGeometry(13.2, 0.82, 0.82);
    const archMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.35 });
    const billboardFrameGeo = new THREE.BoxGeometry(4.58, 2.38, 0.12);
    const billboardPlaneGeo = new THREE.PlaneGeometry(4.4, 2.2);
    const billboardPostGeo = new THREE.CylinderGeometry(0.14, 0.16, 4.9, 8);
    const billboardPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.35 });

    for (let i = 0; i < NUM_CHUNKS; i++) {
      const group = new THREE.Group();
      const z = 14 - i * CHUNK_LEN;
      group.position.z = z;

      // Main 3-lane track surface
      const road = new THREE.Mesh(trackGeo, trackMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = true;
      group.add(road);

      // Left & Right sidewalks
      const swL = new THREE.Mesh(sideWalkGeo, sideWalkMat);
      swL.position.set(-7.3, 0.25, 0);
      swL.receiveShadow = true;
      const swR = new THREE.Mesh(sideWalkGeo, sideWalkMat);
      swR.position.set(7.3, 0.25, 0);
      swR.receiveShadow = true;
      group.add(swL, swR);

      // Glowing neon side edge rails
      const railL = new THREE.Mesh(railStripGeo, this.railGlowMat);
      railL.position.set(-5.55, 0.18, 0);
      const railR = new THREE.Mesh(railStripGeo, this.railGlowMat);
      railR.position.set(5.55, 0.18, 0);
      group.add(railL, railR);

      // Overhead Tehran Metro / Neon Portal Arch every chunk
      const pL = new THREE.Mesh(archPillarGeo, archMat);
      pL.position.set(-6.2, 4.4, 0);
      const pR = new THREE.Mesh(archPillarGeo, archMat);
      pR.position.set(6.2, 4.4, 0);
      const beam = new THREE.Mesh(archBeamGeo, archMat);
      beam.position.set(0, 8.9, 0);
      const beamGlow = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.22, 0.25), this.railGlowMat);
      beamGlow.position.set(0, 8.38, 0.38);
      group.add(pL, pR, beam, beamGlow);

      // Space/Sky Neon Speed Ring (visible in Flight/Space/Infinite eras!)
      const skyRing = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.22, 8, 28, Math.PI), this.ringMat);
      skyRing.position.set(0, 0.2, -CHUNK_LEN * 0.5);
      group.add(skyRing);

      // City buildings, trees & funny Persian billboards along both sides!
      const cityProps = new THREE.Group();
      for (let side of [-1, 1]) {
        for (let b = 0; b < 2; b++) {
          const texIdx = (i * 2 + b + (side > 0 ? 1 : 0)) % this.textures.buildingFacades.length;
          const bHeight = 11 + ((i * 7 + b * 5 + (side > 0 ? 3 : 0)) % 11);
          const bWidth = 7.2;
          const bDepth = 13.5;
          const bMat = new THREE.MeshStandardMaterial({
            map: this.textures.buildingFacades[texIdx],
            roughness: 0.6,
          });
          const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), bMat);
          bMesh.position.set(side * 12.6, bHeight / 2, -8.5 + b * 17);
          cityProps.add(bMesh);
        }

        // Cute Tehran Cypress Tree!
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.28, 1.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x78350f })
        );
        trunk.position.set(side * 7.35, 1.2, 9.5);
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(1.15, 3.8, 7),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 })
        );
        foliage.position.set(side * 7.35, 3.5, 9.5);
        cityProps.add(trunk, foliage);
      }

      // Hilarious roadside Persian satire billboard mounted cleanly on the sidewalk clear of building walls!
      {
        const bbTex = this.textures.billboards[i % this.textures.billboards.length];
        const bbSide = i % 2 === 0 ? -1 : 1;
        const billboardGroup = new THREE.Group();
        const frame = new THREE.Mesh(billboardFrameGeo, billboardPostMat);
        const board = new THREE.Mesh(
          billboardPlaneGeo,
          new THREE.MeshBasicMaterial({ map: bbTex })
        );
        board.position.z = 0.08;
        const post = new THREE.Mesh(billboardPostGeo, billboardPostMat);
        post.position.set(0, -3.55, -0.02);
        billboardGroup.add(frame, board, post);
        billboardGroup.position.set(bbSide * 7.1, 6.1, -15.5);
        billboardGroup.rotation.y = bbSide * -0.78;
        cityProps.add(billboardGroup);
      }

      group.add(cityProps);
      this.scene.add(group);
      this.chunks.push({ group, cityProps, skyRings: skyRing, z });
    }
  }

  private _initParticlePool(count: number): void {
    const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      mesh.visible = false;
      this.particleRoot.add(mesh);
      this.particles.push({
        active: false,
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 20,
        rotSpd: 6,
        life: 0,
        maxLife: 1,
      });
    }
    this.scene.add(this.particleRoot);
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: number[],
    spread = 7,
    upBoost = 6,
    scale = 1.0
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;

      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6);
      p.mesh.scale.setScalar((0.6 + Math.random() * 0.9) * scale);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colors[i % colors.length]);

      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * spread;
      p.vx = Math.cos(ang) * spd;
      p.vy = upBoost * (0.4 + Math.random() * 0.9);
      p.vz = Math.sin(ang) * spd;
      p.gravity = 18;
      p.rotSpd = (Math.random() - 0.5) * 14;
      p.maxLife = 0.45 + Math.random() * 0.45;
      p.life = p.maxLife;
    }
  }

  public updateWorld(dt: number, time: number, forwardSpeed: number, biome: BiomeType): void {
    // 1. Scroll & recycle track chunks seamlessly
    const moveZ = forwardSpeed * dt;
    let farthestZ = 0;
    for (const c of this.chunks) {
      if (c.z < farthestZ) farthestZ = c.z;
    }

    for (const c of this.chunks) {
      c.z += moveZ;
      if (c.z > CHUNK_LEN * 0.85) {
        c.z = farthestZ - CHUNK_LEN;
        farthestZ = c.z;
      }
      c.group.position.z = c.z;
    }

    // 2. Smoothly blend sky, fog, lights & biome props!
    const pal = BIOME_PALETTES[biome];
    const blend = Math.min(1, dt * 2.2);
    this.curSky.lerp(pal.sky, blend);
    this.curFog.lerp(pal.fog, blend);
    this.curAmbient.lerp(pal.ambient, blend);
    this.curSun.lerp(pal.sun, blend);

    if (biome === 'infinite_quantum') {
      // Iridescent shifting rainbow neon rail glow in Infinite Mode!
      const hue = (time * 0.14) % 1;
      this.curRail.setHSL(hue, 0.95, 0.6);
    } else {
      this.curRail.lerp(pal.railGlow, blend);
    }

    (this.scene.background as THREE.Color).copy(this.curSky);
    (this.scene.fog as THREE.FogExp2).color.copy(this.curFog);
    this.hemiLight.color.copy(this.curAmbient);
    this.sunLight.color.copy(this.curSun);
    this.railGlowMat.color.copy(this.curRail);

    this.starMat.opacity += (pal.starOpacity - this.starMat.opacity) * blend;
    this.ringMat.opacity += (pal.ringOpacity - this.ringMat.opacity) * blend;
    this.ringMat.color.copy(this.curRail);

    this.skylineGroup.visible = pal.buildingsVisible;
    this.planetGroup.visible = !pal.buildingsVisible && pal.starOpacity > 0.4;
    if (this.planetGroup.visible) {
      this.planetGroup.rotation.y = time * 0.18;
    }

    for (const c of this.chunks) {
      c.cityProps.visible = pal.buildingsVisible;
    }

    // 3. Update 3D particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += (p.vz + forwardSpeed * 0.35) * dt;
      p.mesh.rotation.x += p.rotSpd * dt;
      p.mesh.rotation.y += p.rotSpd * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, ratio * 0.95));
    }
  }

  // ==================== ENTITY MESH FACTORIES ====================

  public createObstacleMesh(kind: ObstacleKind): {
    mesh: THREE.Group;
    length: number;
    width: number;
    height: number;
    hasRamp: boolean;
    rampLen: number;
  } {
    const g = new THREE.Group();

    if (kind === 'train' || kind === 'train_ramp') {
      const body = new THREE.Mesh(this.trainBodyGeo, this.trainMats);
      body.position.y = TRAIN_ROOF_Y / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      // Rooftop AC units for extra Subway Surfers charm
      const ventMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
      for (const vz of [-4, 0, 4]) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 1.8), ventMat);
        vent.position.set(0, TRAIN_ROOF_Y + 0.12, vz);
        g.add(vent);
      }

      let hasRamp = false;
      let rampLen = 0;
      if (kind === 'train_ramp') {
        hasRamp = true;
        rampLen = 6.0;
        const ramp = new THREE.Mesh(this.rampGeo, this.rampMat);
        // Exact hypotenuse slab spanning flush from track floor (z = +12.75, y = 0) to train roof (z = +6.75, y = 3.15)
        ramp.rotation.x = Math.atan2(TRAIN_ROOF_Y, rampLen);
        ramp.position.set(0, TRAIN_ROOF_Y / 2 - 0.1, 13.5 / 2 + rampLen / 2);
        g.add(ramp);
      }
      return { mesh: g, length: 13.5, width: 2.4, height: TRAIN_ROOF_Y, hasRamp, rampLen };
    }

    if (kind === 'bill') {
      const m = new THREE.Mesh(this.billGeo, this.billMat);
      m.position.y = 0.85;
      m.castShadow = true;
      g.add(m);
      return { mesh: g, length: 1.0, width: 1.9, height: 1.45, hasRamp: false, rampLen: 0 };
    }

    if (kind === 'hurdle') {
      const board = new THREE.Mesh(this.hurdleGeo, this.hurdleMat);
      board.position.y = 0.82;
      const legMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), legMat);
      legL.position.set(-1.05, 0.55, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), legMat);
      legR.position.set(1.05, 0.55, 0);
      g.add(board, legL, legR);
      return { mesh: g, length: 1.0, width: 2.4, height: 1.35, hasRamp: false, rampLen: 0 };
    }

    if (kind === 'overhead') {
      // High Tax Drone Gate — Slide/Roll UNDER! (Clearance under y = 1.42!)
      const sign = new THREE.Mesh(this.overheadBarGeo, this.overheadBarMat);
      sign.position.y = 2.22;
      const pMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.4 });
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.75, 8), pMat);
      pL.position.set(-1.26, 1.38, 0);
      const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.75, 8), pMat);
      pR.position.set(1.26, 1.38, 0);
      g.add(sign, pL, pR);
      return { mesh: g, length: 1.0, width: 2.5, height: 2.8, hasRamp: false, rampLen: 0 };
    }

    if (kind === 'corona') {
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.76, 1),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.45, roughness: 0.4 })
      );
      const spikeGeo = new THREE.ConeGeometry(0.14, 0.42, 6);
      const spikeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.4 });
      const dirs = [
        [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
        [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0],
      ];
      for (const [dx, dy, dz] of dirs) {
        const sp = new THREE.Mesh(spikeGeo, spikeMat);
        sp.position.set(dx * 0.85, dy * 0.85, dz * 0.85);
        sp.lookAt(dx * 2, dy * 2, dz * 2);
        sp.rotateX(Math.PI / 2);
        core.add(sp);
      }
      core.position.y = 1.2;
      g.add(core);
      return { mesh: g, length: 1.6, width: 1.6, height: 1.65, hasRamp: false, rampLen: 0 };
    }

    // Meteor!
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.92, 0),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xdc2626, emissiveIntensity: 0.65, flatShading: true })
    );
    rock.position.y = 1.15;
    g.add(rock);
    return { mesh: g, length: 1.8, width: 1.8, height: 1.8, hasRamp: false, rampLen: 0 };
  }

  public createCollectibleMesh(kind: CollectibleKind): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'coin') {
      const m = new THREE.Mesh(this.coinGeo, this.coinMat);
      m.rotation.z = Math.PI / 2;
      m.rotation.y = Math.PI / 2;
      g.add(m);
      return g;
    }

    if (kind === 'tea') {
      // Glowing Persian Hot Tea Glass in Saucer!
      const saucer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.35, 0.1, 14),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.5 })
      );
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.24, 0.72, 12),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xef4444, emissiveIntensity: 0.55, roughness: 0.2 })
      );
      glass.position.y = 0.4;
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.05, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x22e58b })
      );
      halo.position.y = 0.4;
      g.add(saucer, glass, halo);
      return g;
    }

    if (kind === 'shield') {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.56, 0),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, metalness: 0.5, roughness: 0.15 })
      );
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.05, 8, 20), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
      g.add(orb, ring);
      return g;
    }

    if (kind === 'magnet') {
      const u = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.14, 10, 18, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.5 })
      );
      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      tipL.position.set(-0.45, -0.1, 0);
      const tipR = tipL.clone();
      tipR.position.set(0.45, -0.1, 0);
      g.add(u, tipL, tipR);
      return g;
    }

    // Turbo Lightning Canister!
    const bolt = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.05, 6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.8 })
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 8, 18), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    g.add(bolt, ring);
    return g;
  }

  public createBarrierWall(label: string, subLabel: string): THREE.Group {
    const g = new THREE.Group();
    const tex = this.textures.makeBarrierBanner(label, subLabel);
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 4.4),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
    );
    wall.position.y = 2.6;
    const postMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 8), postMat);
    postL.position.set(-5.3, 2.6, 0);
    const postR = postL.clone();
    postR.position.set(5.3, 2.6, 0);
    g.add(wall, postL, postR);
    return g;
  }
}
