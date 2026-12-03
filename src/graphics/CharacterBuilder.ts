import * as THREE from 'three';
import type { SkinDef, VehicleType } from '../data/milestones';
import type { ProceduralTexturePack } from './ProceduralTextures';

// ==================== UNCLE RIAL (PLAYER 792) ====================
export interface UncleRialAnimState {
  time: number;
  pace: 'stop' | 'walk' | 'jog' | 'run';
  speedNorm: number;
  isGrounded: boolean;
  vy: number;
  isRolling: boolean;
  rollProgress: number;
  isLunging: boolean;
  isInvuln: boolean;
  hasShield: boolean;
  hasMagnet: boolean;
  isSpaceEra: boolean;
  isJetpackEra: boolean;
  bankAngle: number;
  stumbleTimer: number;
  shockLevel: number; // 0..1
}

export class UncleRialRig {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly torsoMesh: THREE.Mesh;
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  private readonly suitMat: THREE.MeshStandardMaterial;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly frontBadgeMesh: THREE.Mesh;
  private readonly backBadgeMesh: THREE.Mesh;

  private readonly hairMesh: THREE.Mesh;
  private readonly capGroup = new THREE.Group();
  private readonly tieMesh: THREE.Mesh;
  private readonly spaceHelmet: THREE.Group;
  private readonly jetpackGroup = new THREE.Group();
  private readonly flameLeft: THREE.Mesh;
  private readonly flameRight: THREE.Mesh;
  private readonly shieldBubble: THREE.Mesh;
  private readonly magnetRing: THREE.Mesh;
  private readonly shadowBlob: THREE.Mesh;
  private readonly leftEye: THREE.Mesh;
  private readonly rightEye: THREE.Mesh;

  private textures: ProceduralTexturePack;
  private currentSkinId = '';

  constructor(textures: ProceduralTexturePack) {
    this.textures = textures;

    // Ground contact shadow (always stays at y=0.04 under player!)
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.68, 20), shadowMat);
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.04;
    this.root.add(this.shadowBlob);

    this.root.add(this.bodyPivot);

    this.suitMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.08 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    this.shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcfa3, roughness: 0.55 });
    const darkHairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    // Torso (chunky Subway Surfers stylized proportions)
    const torsoGeo = new THREE.CapsuleGeometry(0.42, 0.56, 8, 14);
    this.torsoMesh = new THREE.Mesh(torsoGeo, this.suitMat);
    this.torsoMesh.position.y = 1.28;
    this.torsoMesh.castShadow = true;
    this.bodyPivot.add(this.torsoMesh);

    // Shoulder white tracksuit stripes
    const stripeGeo = new THREE.BoxGeometry(0.9, 0.1, 0.24);
    const stripe = new THREE.Mesh(stripeGeo, this.trimMat);
    stripe.position.set(0, 1.56, 0);
    this.bodyPivot.add(stripe);

    // Front & Back "۷۹۲" Jersey Badges (Back badge is front-and-center in gameplay!)
    const badgeGeo = new THREE.PlaneGeometry(0.54, 0.28);
    const initialBadgeTex = textures.makeJerseyBadge('۷۹۲', '#ffffff', '#0f172a');
    const badgeMat = new THREE.MeshBasicMaterial({ map: initialBadgeTex });
    this.frontBadgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
    this.frontBadgeMesh.position.set(0, 1.32, -0.435);
    this.frontBadgeMesh.rotation.y = Math.PI;
    this.bodyPivot.add(this.frontBadgeMesh);

    this.backBadgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
    this.backBadgeMesh.position.set(0, 1.32, 0.435);
    this.bodyPivot.add(this.backBadgeMesh);

    // Office Tie (visible for Office Hero skin)
    const tieGeo = new THREE.ConeGeometry(0.11, 0.46, 4);
    this.tieMesh = new THREE.Mesh(tieGeo, new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
    this.tieMesh.rotation.x = Math.PI;
    this.tieMesh.position.set(0, 1.32, -0.45);
    this.tieMesh.visible = false;
    this.bodyPivot.add(this.tieMesh);

    // Head Group
    this.headGroup.position.set(0, 2.02, 0);
    this.bodyPivot.add(this.headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), skinMat);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.1, 8, 8);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.4, 0, 0);
    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.position.set(0.4, 0, 0);
    this.headGroup.add(earL, earR);

    // Hair Dome
    this.hairMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.435, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      darkHairMat
    );
    this.hairMesh.position.y = 0.04;
    this.headGroup.add(this.hairMesh);

    // Courier Baseball Cap (optional skin)
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
    );
    capDome.position.y = 0.06;
    const capBrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.06, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
    );
    capBrim.position.set(0, 0.14, -0.34);
    this.capGroup.add(capDome, capBrim);
    this.capGroup.visible = false;
    this.headGroup.add(this.capGroup);

    // Eyes (facing -Z, forward along track)
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeGeo = new THREE.SphereGeometry(0.1, 10, 10);
    const pupilGeo = new THREE.SphereGeometry(0.055, 8, 8);

    this.leftEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    this.leftEye.position.set(-0.15, 0.06, -0.36);
    const pL = new THREE.Mesh(pupilGeo, pupilMat);
    pL.position.set(0, 0, -0.065);
    this.leftEye.add(pL);

    this.rightEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    this.rightEye.position.set(0.15, 0.06, -0.36);
    const pR = new THREE.Mesh(pupilGeo, pupilMat);
    pR.position.set(0, 0, -0.065);
    this.rightEye.add(pR);

    this.headGroup.add(this.leftEye, this.rightEye);

    // Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfdba74 }));
    nose.position.set(0, -0.03, -0.43);
    this.headGroup.add(nose);

    // Iconic Persian Mustache!
    const stacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 8), darkHairMat);
    stacheL.rotation.z = Math.PI / 2 + 0.28;
    stacheL.position.set(-0.11, -0.14, -0.4);
    const stacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 8), darkHairMat);
    stacheR.rotation.z = -(Math.PI / 2 + 0.28);
    stacheR.position.set(0.11, -0.14, -0.4);
    this.headGroup.add(stacheL, stacheR);

    // Cardboard Astronaut Helmet (appears in Space Era or Astro skin!)
    this.spaceHelmet = new THREE.Group();
    const glassCube = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.0, 1.02),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
        metalness: 0.1,
      })
    );
    const frameEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.02, 1.04)),
      new THREE.LineBasicMaterial({ color: 0xf59e0b })
    );
    this.spaceHelmet.add(glassCube, frameEdges);
    this.spaceHelmet.visible = false;
    this.headGroup.add(this.spaceHelmet);

    // Tea-Powered Samovar Jetpack (on back, pops out in Sky/Space eras & Turbo Dash!)
    const tankGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.62, 12);
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.25 });
    const tankL = new THREE.Mesh(tankGeo, tankMat);
    tankL.position.set(-0.18, 1.32, 0.5);
    const tankR = new THREE.Mesh(tankGeo, tankMat);
    tankR.position.set(0.18, 1.32, 0.5);

    const flameGeo = new THREE.ConeGeometry(0.13, 0.65, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    this.flameLeft = new THREE.Mesh(flameGeo, flameMat);
    this.flameLeft.rotation.x = Math.PI;
    this.flameLeft.position.set(-0.18, 0.72, 0.5);
    this.flameRight = new THREE.Mesh(flameGeo, flameMat);
    this.flameRight.rotation.x = Math.PI;
    this.flameRight.position.set(0.18, 0.72, 0.5);

    this.jetpackGroup.add(tankL, tankR, this.flameLeft, this.flameRight);
    this.jetpackGroup.visible = false;
    this.bodyPivot.add(this.jetpackGroup);

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.12, 0.44, 6, 10);
    const handGeo = new THREE.SphereGeometry(0.13, 10, 10);

    this.leftArmPivot.position.set(-0.54, 1.52, 0);
    const armL = new THREE.Mesh(armGeo, this.suitMat);
    armL.position.y = -0.26;
    const handL = new THREE.Mesh(handGeo, skinMat);
    handL.position.y = -0.56;
    this.leftArmPivot.add(armL, handL);

    this.rightArmPivot.position.set(0.54, 1.52, 0);
    const armR = new THREE.Mesh(armGeo, this.suitMat);
    armR.position.y = -0.26;
    const handR = new THREE.Mesh(handGeo, skinMat);
    handR.position.y = -0.56;
    this.rightArmPivot.add(armR, handR);
    this.bodyPivot.add(this.leftArmPivot, this.rightArmPivot);

    // Legs & Chunky Sneakers
    const legGeo = new THREE.CapsuleGeometry(0.145, 0.48, 6, 10);
    const shoeGeo = new THREE.BoxGeometry(0.3, 0.2, 0.52);

    this.leftLegPivot.position.set(-0.21, 0.86, 0);
    const legL = new THREE.Mesh(legGeo, this.suitMat);
    legL.position.y = -0.32;
    const shoeL = new THREE.Mesh(shoeGeo, this.shoeMat);
    shoeL.position.set(0, -0.74, -0.09);
    this.leftLegPivot.add(legL, shoeL);

    this.rightLegPivot.position.set(0.21, 0.86, 0);
    const legR = new THREE.Mesh(legGeo, this.suitMat);
    legR.position.y = -0.32;
    const shoeR = new THREE.Mesh(shoeGeo, this.shoeMat);
    shoeR.position.set(0, -0.74, -0.09);
    this.rightLegPivot.add(legR, shoeR);
    this.bodyPivot.add(this.leftLegPivot, this.rightLegPivot);

    // Golden Shield Bubble
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.42, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        wireframe: false,
        depthWrite: false,
      })
    );
    this.shieldBubble.position.y = 1.28;
    const shieldWire = new THREE.Mesh(
      new THREE.SphereGeometry(1.44, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, wireframe: true, transparent: true, opacity: 0.35 })
    );
    this.shieldBubble.add(shieldWire);
    this.shieldBubble.visible = false;
    this.bodyPivot.add(this.shieldBubble);

    // Subsidy Magnet Ring
    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.2, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.75 })
    );
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.position.y = 1.1;
    this.magnetRing.visible = false;
    this.bodyPivot.add(this.magnetRing);
  }

  public applySkin(skin: SkinDef): void {
    if (this.currentSkinId === skin.id) return;
    this.currentSkinId = skin.id;
    this.suitMat.color.setHex(skin.suitColor);
    this.trimMat.color.setHex(skin.trimColor);
    this.shoeMat.color.setHex(skin.shoeColor);

    const tex = this.textures.makeJerseyBadge(skin.badgeText, '#ffffff', '#0f172a');
    (this.frontBadgeMesh.material as THREE.MeshBasicMaterial).map = tex;
    (this.frontBadgeMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;

    this.tieMesh.visible = skin.hatType === 'tie';
    this.capGroup.visible = skin.hatType === 'cap';
    this.hairMesh.visible = skin.hatType === 'hair' || skin.hatType === 'tie';
  }

  public update(st: UncleRialAnimState, groundY: number): void {
    // Invulnerability flicker
    this.bodyPivot.visible = !(st.isInvuln && !st.isLunging && Math.floor(st.time * 18) % 2 === 0);

    // Shadow stays glued to current floor/train roof under player
    const heightAboveGround = Math.max(0, this.root.position.y - groundY);
    this.shadowBlob.position.y = -heightAboveGround + 0.04;
    const sScale = Math.max(0.28, 1 - heightAboveGround / 6.5);
    this.shadowBlob.scale.set(sScale, sScale, 1);

    // Space helmet & Jetpack visibility
    this.spaceHelmet.visible = st.isSpaceEra || this.currentSkinId === 'astro_cardboard';
    this.jetpackGroup.visible = st.isJetpackEra || st.isLunging;
    if (this.jetpackGroup.visible) {
      const fScale = st.isLunging ? 1.8 + Math.random() * 0.7 : 0.75 + Math.random() * 0.35;
      this.flameLeft.scale.set(1, fScale, 1);
      this.flameRight.scale.set(1, fScale, 1);
    }

    // Powerup auras
    this.shieldBubble.visible = st.hasShield;
    if (st.hasShield) {
      this.shieldBubble.rotation.y = st.time * 1.4;
    }
    this.magnetRing.visible = st.hasMagnet;
    if (st.hasMagnet) {
      this.magnetRing.rotation.z = st.time * 5.2;
      this.magnetRing.position.y = 1.0 + Math.sin(st.time * 8) * 0.25;
    }

    // Eyes widen as Dollar price gets crazier!
    const eyeScale = 1 + st.shockLevel * 0.42;
    this.leftEye.scale.setScalar(eyeScale);
    this.rightEye.scale.setScalar(eyeScale);

    // Reset body transforms before pose
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, st.bankAngle);
    this.bodyPivot.scale.set(1, 1, 1);

    if (st.isRolling) {
      // Subway Surfers tucked fast-forward somersault!
      this.bodyPivot.position.y = 0.72;
      this.bodyPivot.rotation.x = -st.rollProgress * Math.PI * 2;
      this.bodyPivot.scale.set(1.06, 0.74, 1.06);
      this.leftLegPivot.rotation.x = 1.25;
      this.rightLegPivot.rotation.x = 1.25;
      this.leftArmPivot.rotation.x = -1.4;
      this.rightArmPivot.rotation.x = -1.4;
      return;
    }

    if (st.isLunging) {
      // Heroic Superman Grab Lunge toward Mr. Dollar!
      this.bodyPivot.rotation.x = -0.68;
      this.bodyPivot.position.y = 0.25;
      this.leftArmPivot.rotation.x = -2.45;
      this.rightArmPivot.rotation.x = -2.45;
      this.leftLegPivot.rotation.x = 0.9 + Math.sin(st.time * 28) * 0.25;
      this.rightLegPivot.rotation.x = 0.9 - Math.sin(st.time * 28) * 0.25;
      return;
    }

    if (!st.isGrounded) {
      // Dynamic mid-air jump pose!
      const pitch = Math.max(-0.35, Math.min(0.35, -st.vy * 0.02));
      this.bodyPivot.rotation.x = pitch;
      this.leftLegPivot.rotation.x = st.vy > 0 ? -0.7 : 0.45;
      this.rightLegPivot.rotation.x = st.vy > 0 ? 0.55 : -0.3;
      this.leftArmPivot.rotation.x = -1.75;
      this.rightArmPivot.rotation.x = -1.45;
      this.leftArmPivot.rotation.z = -0.35;
      this.rightArmPivot.rotation.z = 0.35;
      return;
    }

    this.leftArmPivot.rotation.z = 0;
    this.rightArmPivot.rotation.z = 0;

    if (st.pace === 'stop') {
      // Hilarious tired panting / hands-on-knees waiting stance!
      const breath = Math.sin(st.time * 5.2);
      this.bodyPivot.rotation.x = -0.22 + breath * 0.04;
      this.bodyPivot.position.y = breath * 0.04;
      this.leftLegPivot.rotation.x = 0.12;
      this.rightLegPivot.rotation.x = -0.12;
      this.leftArmPivot.rotation.x = -0.55;
      this.rightArmPivot.rotation.x = -0.55;
      this.headGroup.rotation.y = Math.sin(st.time * 1.8) * 0.18;
      return;
    }

    // Walking, Jogging (هروله) or Full Running cycle!
    const freq =
      st.pace === 'walk'
        ? 8.2
        : st.pace === 'jog'
          ? 12.2 + st.speedNorm * 3.0
          : 15.0 + st.speedNorm * 6.5;
    const amp = st.pace === 'walk' ? 0.48 : st.pace === 'jog' ? 0.78 : 1.08;
    const phase = st.time * freq;

    const legSwing = Math.sin(phase) * amp;
    this.leftLegPivot.rotation.x = legSwing;
    this.rightLegPivot.rotation.x = -legSwing;
    this.leftArmPivot.rotation.x = -legSwing * 0.9;
    this.rightArmPivot.rotation.x = legSwing * 0.9;

    // Energetic vertical bounce + forward sprint lean
    const bounceAmp = st.pace === 'walk' ? 0.07 : st.pace === 'jog' ? 0.13 : 0.19;
    this.bodyPivot.position.y = Math.abs(Math.cos(phase)) * bounceAmp;
    this.bodyPivot.rotation.x =
      st.pace === 'walk' ? -0.05 : st.pace === 'jog' ? -0.12 : -0.19 - st.speedNorm * 0.12;
    this.headGroup.rotation.y = st.stumbleTimer > 0 ? Math.sin(st.time * 32) * 0.45 : Math.sin(phase * 0.5) * 0.08;
  }
}

// ==================== MR. DOLLAR (THE CHEEKY TARGET!) ====================
export type DollarBehaviorMode =
  | 'fleeing'
  | 'braking'
  | 'taunting'
  | 'sneaking_back'
  | 'poking'
  | 'frozen'
  | 'caught'
  | 'zooming';

export interface DollarPhysicsVisual {
  groundY: number;
  isGrounded: boolean;
  vy: number;
  isDucking: boolean;
}

export class MrDollarRig {
  public readonly root = new THREE.Group();
  private readonly charGroup = new THREE.Group();
  private readonly billBody: THREE.Mesh;
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly sunglasses: THREE.Group;
  private readonly crown: THREE.Group;
  private readonly maskMesh: THREE.Mesh;
  private readonly panicMouth: THREE.Mesh;
  private readonly smirkMouth: THREE.Mesh;
  private readonly ambushRing: THREE.Mesh;
  private readonly shadowBlob: THREE.Mesh;

  private readonly vehicleContainer = new THREE.Group();
  private readonly vehicles: Record<VehicleType, THREE.Group> = {} as Record<VehicleType, THREE.Group>;
  private readonly spinningWheels: THREE.Object3D[] = [];
  private readonly horizontalSpinners: THREE.Object3D[] = [];
  private readonly thrusterFlames: THREE.Mesh[] = [];
  private activeVehicle: VehicleType = 'walk';
  private facingYaw = 0; // 0 = facing away (-Z), Math.PI = facing player (+Z)

  constructor(textures: ProceduralTexturePack) {
    // Contact shadow
    this.shadowBlob = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 22),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
    );
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.05;
    this.root.add(this.shadowBlob);

    // Pulsing golden "AMBUSH / CATCH ME NOW!" target ring
    this.ambushRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.ambushRing.rotation.x = -Math.PI / 2;
    this.ambushRing.position.y = 0.09;
    this.ambushRing.visible = false;
    this.root.add(this.ambushRing);

    this.root.add(this.vehicleContainer);
    this.root.add(this.charGroup);

    // Mr. Dollar's iconic 3D Green Banknote Body!
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
    const frontMat = new THREE.MeshStandardMaterial({ map: textures.dollarFront, roughness: 0.35, metalness: 0.05 });
    const backMat = new THREE.MeshStandardMaterial({ map: textures.dollarBack, roughness: 0.35, metalness: 0.05 });

    // Box faces order: +x, -x, +y, -y, +z (facing player when yaw=0!), -z (forward)
    // Wait: when charGroup.rotation.y = 0, Mr. Dollar is running AWAY (-Z), so his BACK faces +Z (towards camera),
    // and his FACE faces -Z! When he spins 180° (rotation.y = Math.PI) to taunt us, his FACE turns toward +Z (camera)!
    const materials = [edgeMat, edgeMat, edgeMat, edgeMat, backMat, frontMat];
    this.billBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.05, 0.22), materials);
    this.billBody.position.y = 1.65;
    this.billBody.castShadow = true;
    this.charGroup.add(this.billBody);

    // Big expressive cartoon eyes on his FRONT face (-Z local)
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeGeo = new THREE.SphereGeometry(0.18, 12, 12);
    const pupilGeo = new THREE.SphereGeometry(0.09, 10, 10);

    const eL = new THREE.Mesh(eyeGeo, eyeWhite);
    eL.position.set(-0.32, 0.45, -0.14);
    const pL = new THREE.Mesh(pupilGeo, pupilMat);
    pL.position.set(0, 0, -0.13);
    eL.add(pL);

    const eR = new THREE.Mesh(eyeGeo, eyeWhite);
    eR.position.set(0.32, 0.45, -0.14);
    const pR = new THREE.Mesh(pupilGeo, pupilMat);
    pR.position.set(0, 0, -0.13);
    eR.add(pR);
    this.billBody.add(eL, eR);

    // Cool Black Sunglasses (slide down comically when panicked!)
    this.sunglasses = new THREE.Group();
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.15, metalness: 0.7 });
    const lensGeo = new THREE.BoxGeometry(0.42, 0.24, 0.08);
    const lensL = new THREE.Mesh(lensGeo, shadeMat);
    lensL.position.set(-0.31, 0, 0);
    const lensR = new THREE.Mesh(lensGeo, shadeMat);
    lensR.position.set(0.31, 0, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    this.sunglasses.add(lensL, lensR, bridge);
    this.sunglasses.position.set(0, 0.46, -0.25);
    this.billBody.add(this.sunglasses);

    // Mischievous Smirk vs Panicked "O" Mouth
    this.smirkMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.04, 8, 14, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x14532d })
    );
    this.smirkMouth.rotation.z = Math.PI;
    this.smirkMouth.position.set(0, 0.12, -0.13);
    this.billBody.add(this.smirkMouth);

    this.panicMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.05, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 })
    );
    this.panicMouth.position.set(0, 0.05, -0.14);
    this.panicMouth.visible = false;
    this.billBody.add(this.panicMouth);

    // Surgical Corona Mask (1398/12 - 1399/04 gag!)
    this.maskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.36, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 })
    );
    this.maskMesh.position.set(0, 0.06, -0.17);
    this.maskMesh.visible = false;
    this.billBody.add(this.maskMesh);

    // Golden Crown on top of Mr. Dollar's head!
    this.crown = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2, emissive: 0x854d0e, emissiveIntensity: 0.25 });
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.24, 12), goldMat);
    this.crown.add(crownBand);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), goldMat);
      spike.position.set(Math.cos(ang) * 0.28, 0.2, Math.sin(ang) * 0.28);
      this.crown.add(spike);
    }
    this.crown.position.set(0, 1.18, 0);
    this.crown.rotation.z = 0.14;
    this.billBody.add(this.crown);

    // Cartoon White-Gloved Arms & Red Sneakers
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const sneakerMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });

    const armCyl = new THREE.CapsuleGeometry(0.09, 0.52, 6, 8);
    const gloveGeo = new THREE.SphereGeometry(0.16, 10, 10);

    this.leftArm.position.set(-0.85, 1.82, 0);
    const aL = new THREE.Mesh(armCyl, limbMat);
    aL.position.y = -0.3;
    const gL = new THREE.Mesh(gloveGeo, gloveMat);
    gL.position.y = -0.62;
    this.leftArm.add(aL, gL);

    this.rightArm.position.set(0.85, 1.82, 0);
    const aR = new THREE.Mesh(armCyl, limbMat);
    aR.position.y = -0.3;
    const gR = new THREE.Mesh(gloveGeo, gloveMat);
    gR.position.y = -0.62;
    this.rightArm.add(aR, gR);
    this.charGroup.add(this.leftArm, this.rightArm);

    const legCyl = new THREE.CapsuleGeometry(0.1, 0.45, 6, 8);
    const shoeGeo = new THREE.BoxGeometry(0.28, 0.2, 0.5);

    this.leftLeg.position.set(-0.34, 0.72, 0);
    const lL = new THREE.Mesh(legCyl, limbMat);
    lL.position.y = -0.28;
    const sL = new THREE.Mesh(shoeGeo, sneakerMat);
    sL.position.set(0, -0.62, -0.09);
    this.leftLeg.add(lL, sL);

    this.rightLeg.position.set(0.34, 0.72, 0);
    const lR = new THREE.Mesh(legCyl, limbMat);
    lR.position.y = -0.28;
    const sR = new THREE.Mesh(shoeGeo, sneakerMat);
    sR.position.set(0, -0.62, -0.09);
    this.rightLeg.add(lR, sR);
    this.charGroup.add(this.leftLeg, this.rightLeg);

    // Build all 12 Procedural 3D Vehicles!
    this._buildAllVehicles();
    this.setVehicle('walk');
  }

  private _makeWheel(radius = 0.36, width = 0.14): THREE.Mesh {
    const w = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    w.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width + 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 })
    );
    w.add(hub);
    this.spinningWheels.push(w);
    return w;
  }

  private _makeFlame(colorHex: number, radius: number, length: number): THREE.Mesh {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(radius, length, 10),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88 })
    );
    f.rotation.x = Math.PI / 2;
    this.thrusterFlames.push(f);
    return f;
  }

  private _buildAllVehicles(): void {
    const emptyWalk = new THREE.Group();
    const emptyRun = new THREE.Group();

    // Bike
    const bike = new THREE.Group();
    const bikeFrameMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.4, roughness: 0.3 });
    const wF = this._makeWheel(0.42, 0.1);
    wF.position.set(0, 0.42, -0.82);
    const wB = this._makeWheel(0.42, 0.1);
    wB.position.set(0, 0.42, 0.82);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.65), bikeFrameMat);
    bar.position.set(0, 0.78, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    handle.position.set(0, 1.25, -0.78);
    bike.add(wF, wB, bar, handle);

    // Moto
    const moto = new THREE.Group();
    const motoBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.6, 1.85),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.6, roughness: 0.2 })
    );
    motoBody.position.set(0, 0.78, 0);
    const mw1 = this._makeWheel(0.45, 0.24);
    mw1.position.set(0, 0.45, -0.92);
    const mw2 = this._makeWheel(0.45, 0.28);
    mw2.position.set(0, 0.45, 0.92);
    const motoFlame = this._makeFlame(0xf97316, 0.18, 0.85);
    motoFlame.position.set(0, 0.62, 1.45);
    moto.add(motoBody, mw1, mw2, motoFlame);

    // Scooter (Cooldown!)
    const scooter = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.4), new THREE.MeshStandardMaterial({ color: 0x22e58b }));
    deck.position.set(0, 0.24, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    stem.position.set(0, 0.9, -0.62);
    const sw1 = this._makeWheel(0.2, 0.1);
    sw1.position.set(0, 0.2, -0.62);
    const sw2 = this._makeWheel(0.2, 0.1);
    sw2.position.set(0, 0.2, 0.62);
    scooter.add(deck, stem, sw1, sw2);

    // Paykan-style Retro Car
    const car = new THREE.Group();
    const carMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3, metalness: 0.2 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 2.9), carMat);
    chassis.position.set(0, 0.68, 0);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 }));
    bumper.position.set(0, 0.42, 1.48);
    const cw1 = this._makeWheel(0.36, 0.22); cw1.position.set(-0.98, 0.36, -0.85);
    const cw2 = this._makeWheel(0.36, 0.22); cw2.position.set(0.98, 0.36, -0.85);
    const cw3 = this._makeWheel(0.36, 0.22); cw3.position.set(-0.98, 0.36, 0.85);
    const cw4 = this._makeWheel(0.36, 0.22); cw4.position.set(0.98, 0.36, 0.85);
    car.add(chassis, bumper, cw1, cw2, cw3, cw4);

    // F1 Race Car
    const f1 = new THREE.Group();
    const f1Mat = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.55, roughness: 0.2 });
    const f1Body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.52, 3.2), f1Mat);
    f1Body.position.set(0, 0.55, 0);
    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    frontWing.position.set(0, 0.32, -1.65);
    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.5), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    rearWing.position.set(0, 1.2, 1.48);
    const fw1 = this._makeWheel(0.38, 0.34); fw1.position.set(-0.95, 0.38, -1.0);
    const fw2 = this._makeWheel(0.38, 0.34); fw2.position.set(0.95, 0.38, -1.0);
    const fw3 = this._makeWheel(0.42, 0.42); fw3.position.set(-0.98, 0.42, 0.95);
    const fw4 = this._makeWheel(0.42, 0.42); fw4.position.set(0.98, 0.42, 0.95);
    const f1Flame = this._makeFlame(0x38bdf8, 0.22, 1.2);
    f1Flame.position.set(0, 0.55, 2.1);
    f1.add(f1Body, frontWing, rearWing, fw1, fw2, fw3, fw4, f1Flame);

    // Supersonic Jet Plane
    const plane = new THREE.Group();
    const jetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.65, roughness: 0.2 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 3.3, 12), jetMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.y = 0.95;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.2), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5 }));
    wings.position.set(0, 0.95, 0.1);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.8), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    tail.position.set(0, 1.45, 1.35);
    const jetFlame = this._makeFlame(0x38bdf8, 0.34, 1.8);
    jetFlame.position.set(0, 0.95, 2.3);
    plane.add(fuselage, wings, tail, jetFlame);

    // Space Rocket
    const rocket = new THREE.Group();
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 3.1, 14), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.5, roughness: 0.25 }));
    rBody.rotation.x = Math.PI / 2;
    rBody.position.y = 1.05;
    const rNose = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.2, 14), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    rNose.rotation.x = -Math.PI / 2;
    rNose.position.set(0, 1.05, -2.15);
    const rFin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 1.0), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    rFin.position.set(0, 1.05, 1.05);
    const rFlame = this._makeFlame(0xf97316, 0.55, 2.6);
    rFlame.position.set(0, 1.05, 2.75);
    rocket.add(rBody, rNose, rFin, rFlame);

    // Glowing Alien UFO
    const ufo = new THREE.Group();
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.9, 0.55, 20),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, metalness: 0.75, roughness: 0.18, emissive: 0x581c87, emissiveIntensity: 0.4 })
    );
    saucer.position.y = 0.95;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    dome.position.y = 1.22;
    const ufoRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.11, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x22e58b })
    );
    ufoRing.rotation.x = Math.PI / 2;
    ufoRing.position.y = 0.9;
    this.horizontalSpinners.push(ufoRing);
    ufo.add(saucer, dome, ufoRing);

    // Blazing Comet
    const comet = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.15, 1),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true })
    );
    core.position.y = 1.2;
    const cFlame = this._makeFlame(0xf43f5e, 0.95, 3.8);
    cFlame.position.set(0, 1.2, 2.4);
    comet.add(core, cFlame);

    // Big Bang / 300k Supernova Aura
    const bigbang = new THREE.Group();
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.12, 10, 28), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    ring1.position.y = 1.45;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.09, 10, 28), new THREE.MeshBasicMaterial({ color: 0xc084fc }));
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 1.45;
    const bbFlame = this._makeFlame(0xfde047, 1.15, 4.4);
    bbFlame.position.set(0, 1.35, 2.6);
    this.horizontalSpinners.push(ring1, ring2);
    bigbang.add(ring1, ring2, bbFlame);

    this.vehicles.walk = emptyWalk;
    this.vehicles.run = emptyRun;
    this.vehicles.bike = bike;
    this.vehicles.moto = moto;
    this.vehicles.scooter = scooter;
    this.vehicles.car = car;
    this.vehicles.f1 = f1;
    this.vehicles.plane = plane;
    this.vehicles.rocket = rocket;
    this.vehicles.ufo = ufo;
    this.vehicles.comet = comet;
    this.vehicles.bigbang = bigbang;

    for (const v of Object.values(this.vehicles)) {
      v.visible = false;
      this.vehicleContainer.add(v);
    }
  }

  public setVehicle(v: VehicleType): void {
    if (this.activeVehicle === v && this.vehicles[v].visible) return;
    this.vehicles[this.activeVehicle].visible = false;
    this.activeVehicle = v;
    this.vehicles[v].visible = true;
  }

  public setCoronaMask(show: boolean): void {
    this.maskMesh.visible = show;
  }

  public update(
    dt: number,
    time: number,
    mode: DollarBehaviorMode,
    laneTilt: number,
    phys: DollarPhysicsVisual = { groundY: 0, isGrounded: true, vy: 0, isDucking: false }
  ): void {
    const isFoot = this.activeVehicle === 'walk' || this.activeVehicle === 'run';
    const isHoverVehicle =
      this.activeVehicle === 'plane' ||
      this.activeVehicle === 'rocket' ||
      this.activeVehicle === 'ufo' ||
      this.activeVehicle === 'comet' ||
      this.activeVehicle === 'bigbang';

    // Keep contact shadow and ambush target ring glued to the floor/train roof beneath Mr. Dollar!
    const heightAboveGround = Math.max(0, this.root.position.y - phys.groundY);
    this.shadowBlob.position.y = -heightAboveGround + 0.05;
    const shadowScale = Math.max(0.28, 1 - heightAboveGround / 7.5);
    this.shadowBlob.scale.set(shadowScale, shadowScale, 1);
    this.ambushRing.position.y = -heightAboveGround + 0.09;

    // Target facing direction:
    // fleeing / zooming = 0 (running away along -Z, glancing back slightly)
    // taunting / sneaking_back / poking = Math.PI (facing directly at Uncle Rial!)
    const targetYaw =
      mode === 'taunting' || mode === 'sneaking_back' || mode === 'poking'
        ? Math.PI
        : mode === 'braking'
          ? Math.PI * 0.72
          : 0;

    // Smooth angle lerp
    const diff = targetYaw - this.facingYaw;
    this.facingYaw += diff * Math.min(1, dt * 9.5);
    this.charGroup.rotation.y = this.facingYaw;
    this.vehicleContainer.rotation.y = this.facingYaw;

    // Spin vehicle wheels, glowing saucers & flicker flames
    const wheelSpd =
      mode === 'frozen'
        ? 0
        : mode === 'taunting' || mode === 'poking'
          ? 1.5
          : mode === 'sneaking_back'
            ? -3.5
            : 16;
    for (const w of this.spinningWheels) {
      w.rotation.x -= wheelSpd * dt;
    }
    const spinnerSpd = mode === 'frozen' ? 0 : 3.2;
    for (const hs of this.horizontalSpinners) {
      hs.rotation.z += spinnerSpd * dt;
    }
    for (const f of this.thrusterFlames) {
      const s = mode === 'frozen' ? 0.25 : mode === 'taunting' ? 0.35 : 0.85 + Math.random() * 0.55;
      f.scale.set(1, s, 1);
    }

    // Gentle hover bob when airborne vehicle is cruising (vertical obstacle clearance is handled in root.position.y!)
    const baseHover =
      isHoverVehicle && mode !== 'sneaking_back' && mode !== 'poking' && mode !== 'frozen'
        ? Math.sin(time * 3.8) * 0.22
        : 0;

    const rideSeatOffset = isFoot ? 0 : this.activeVehicle === 'scooter' ? 0.35 : 0.92;
    this.vehicleContainer.position.y = baseHover;
    this.vehicleContainer.rotation.z = laneTilt * 0.6;
    this.vehicleContainer.rotation.x = !phys.isGrounded && !isHoverVehicle
      ? Math.max(-0.35, Math.min(0.35, -phys.vy * 0.022))
      : 0;

    // Show pulsing golden target ring when he's close enough to ambush-catch!
    this.ambushRing.visible = mode === 'poking' || mode === 'sneaking_back';
    if (this.ambushRing.visible) {
      const pulse = 1 + Math.sin(time * 10) * 0.16;
      this.ambushRing.scale.set(pulse, pulse, 1);
    }

    // Expressions: Panic vs Smug
    const isPanicked = mode === 'caught';
    this.panicMouth.visible = isPanicked;
    this.smirkMouth.visible = !isPanicked;
    this.sunglasses.position.y = isPanicked ? 0.22 : 0.46;
    this.sunglasses.rotation.z = isPanicked ? 0.32 : Math.sin(time * 4) * 0.04;
    this.crown.rotation.y = time * 1.6;

    // Reset body local posture
    this.charGroup.position.set(0, baseHover + rideSeatOffset, 0);
    this.charGroup.rotation.x = 0;
    this.charGroup.rotation.z = laneTilt;
    this.charGroup.scale.set(1, 1, 1);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);

    // Duck / slide underneath overhead tax gates with zero clipping!
    if (phys.isDucking && mode !== 'caught') {
      this.charGroup.scale.set(1.08, 0.52, 1.08);
      this.charGroup.position.y = baseHover + (isFoot ? 0.05 : rideSeatOffset * 0.48);
      this.charGroup.rotation.x = mode === 'sneaking_back' ? -0.45 : 0.45;
      this.leftArm.rotation.x = -1.2;
      this.rightArm.rotation.x = -1.2;
      this.leftLeg.rotation.x = 0.85;
      this.rightLeg.rotation.x = 0.85;
      return;
    }

    if (mode === 'caught') {
      // Frantic flailing while Uncle Rial grabs him!
      this.charGroup.rotation.y = time * 18;
      this.charGroup.position.y += 0.35 + Math.abs(Math.sin(time * 24)) * 0.35;
      this.leftArm.rotation.z = -2.2 + Math.sin(time * 32) * 0.6;
      this.rightArm.rotation.z = 2.2 - Math.sin(time * 32) * 0.6;
      this.leftLeg.rotation.x = Math.sin(time * 30) * 1.1;
      this.rightLeg.rotation.x = -Math.sin(time * 30) * 1.1;
      return;
    }

    // Dynamic Mid-Air Parkour Jump Pose when leaping over bills, hurdles, or between train roofs!
    if (!phys.isGrounded && !isHoverVehicle) {
      this.charGroup.rotation.x = Math.max(-0.32, Math.min(0.32, -phys.vy * 0.02));
      this.leftArm.rotation.z = -1.9;
      this.rightArm.rotation.z = 1.9;
      this.leftLeg.rotation.x = phys.vy > 0 ? -0.75 : 0.45;
      this.rightLeg.rotation.x = phys.vy > 0 ? 0.6 : -0.35;
      return;
    }

    if (mode === 'taunting') {
      // Hilarious smug bounce + mocking wave!
      const bounce = Math.abs(Math.sin(time * 9.5)) * 0.32;
      this.charGroup.position.y += bounce;
      this.charGroup.rotation.z = Math.sin(time * 6.5) * 0.14;
      this.leftArm.rotation.z = -0.55; // Hand on hip
      this.rightArm.rotation.z = 2.4 + Math.sin(time * 16) * 0.55; // Waving cheekily "Come here!"
      return;
    }

    if (mode === 'sneaking_back') {
      // Adorable exaggerated cartoon tiptoe creeping toward Uncle Rial!
      const stepPhase = time * 6.5;
      this.charGroup.rotation.x = -0.26; // Leaning curiously forward toward player
      this.charGroup.rotation.z = Math.sin(stepPhase) * 0.16;
      this.charGroup.position.y += Math.abs(Math.sin(stepPhase)) * 0.22;
      this.leftLeg.rotation.x = Math.sin(stepPhase) * 0.85;
      this.rightLeg.rotation.x = -Math.sin(stepPhase) * 0.85;
      this.leftArm.rotation.x = -0.8 + Math.cos(stepPhase) * 0.3;
      this.rightArm.rotation.x = -0.8 - Math.cos(stepPhase) * 0.3;
      this.leftArm.rotation.z = -0.35;
      this.rightArm.rotation.z = 0.35;
      return;
    }

    if (mode === 'poking') {
      // Cheeky nose-boop dance right in front of Uncle Rial!
      this.charGroup.position.y += Math.abs(Math.sin(time * 12)) * 0.4;
      this.charGroup.rotation.z = Math.sin(time * 12) * 0.22;
      this.leftArm.rotation.z = -2.2 + Math.sin(time * 18) * 0.4;
      this.rightArm.rotation.z = 2.2 - Math.sin(time * 18) * 0.4;
      return;
    }

    if (mode === 'frozen') {
      // Frozen statue pose during Red-Light Doll / Stop freeze!
      this.charGroup.rotation.set(0, this.facingYaw, 0);
      if (isFoot) {
        this.leftArm.rotation.set(0, 0, -0.15);
        this.rightArm.rotation.set(0, 0, 0.15);
        this.leftLeg.rotation.set(0, 0, 0);
        this.rightLeg.rotation.set(0, 0, 0);
      } else {
        this.leftArm.rotation.set(-1.1, 0, 0);
        this.rightArm.rotation.set(-1.1, 0, 0);
        this.leftLeg.rotation.set(-0.6, 0, 0);
        this.rightLeg.rotation.set(-0.6, 0, 0);
      }
      return;
    }

    if (mode === 'braking') {
      this.charGroup.rotation.x = 0.28;
      this.leftArm.rotation.z = -1.3;
      this.rightArm.rotation.z = 1.3;
      return;
    }

    // Fleeing or Zooming!
    const runSpd = mode === 'zooming' ? 24 : this.activeVehicle === 'walk' ? 9 : 16;
    const swing = Math.sin(time * runSpd);
    if (isFoot) {
      this.leftLeg.rotation.x = swing * 0.95;
      this.rightLeg.rotation.x = -swing * 0.95;
      this.leftArm.rotation.x = -swing * 0.85;
      this.rightArm.rotation.x = swing * 0.85;
      this.charGroup.position.y += Math.abs(Math.cos(time * runSpd)) * 0.2;
      this.charGroup.rotation.x = -0.14;
    } else {
      // Riding a vehicle: hands gripping handlebars/wheel + rhythmic groove!
      this.leftArm.rotation.x = -1.1;
      this.rightArm.rotation.x = -1.1;
      this.leftLeg.rotation.x = -0.6;
      this.rightLeg.rotation.x = -0.6;
      this.charGroup.rotation.z += Math.sin(time * 5) * 0.08;
    }
  }
}

// ==================== GIANT CENTRAL BANK RED-LIGHT DOLL ====================
export class CentralBankDollRig {
  public readonly root = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly laserLeft: THREE.Mesh;
  private readonly laserRight: THREE.Mesh;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private headYaw = 0;

  constructor(textures: ProceduralTexturePack) {
    // Dress & Torso (Squid-Game parody colors: bright yellow top + vivid orange dress)
    const dress = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 5.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
    );
    dress.position.y = 2.6;
    const shirt = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.8, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    );
    shirt.position.y = 5.4;

    // Giant "ارز جهانگیری ۴,۲۰۰" Plaque on Chest
    const plaqueTex = textures.makeDollPlaque('ارز جهانگیری', '۴,۲۰۰');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.6),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, 5.25, 1.76);
    this.root.add(dress, shirt, plaque);

    // Giant Rotatable Head
    this.headGroup.position.set(0, 7.6, 0);
    this.root.add(this.headGroup);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 18, 16),
      new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.5 })
    );
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(1.72, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
    );
    hair.position.y = 0.15;
    // Cute Twin Pigtails
    const pigtailGeo = new THREE.SphereGeometry(0.62, 10, 10);
    const ptL = new THREE.Mesh(pigtailGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    ptL.position.set(-1.85, -0.1, 0);
    const ptR = new THREE.Mesh(pigtailGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    ptR.position.set(1.85, -0.1, 0);

    // Glowing Scanner Eyes (facing +Z towards player when headYaw = 0!)
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x22e58b });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), this.eyeMat);
    eyeL.position.set(-0.58, 0.18, 1.48);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), this.eyeMat);
    eyeR.position.set(0.58, 0.18, 1.48);

    // Twin Red Scanner Laser Cones
    const laserGeo = new THREE.ConeGeometry(3.2, 48, 12, 1, true);
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.laserLeft = new THREE.Mesh(laserGeo, laserMat);
    this.laserLeft.rotation.x = -Math.PI / 2;
    this.laserLeft.position.set(-0.58, 0.18, 25.5);

    this.laserRight = new THREE.Mesh(laserGeo, laserMat);
    this.laserRight.rotation.x = -Math.PI / 2;
    this.laserRight.position.set(0.58, 0.18, 25.5);

    this.headGroup.add(head, hair, ptL, ptR, eyeL, eyeR, this.laserLeft, this.laserRight);
    this.root.visible = false;
  }

  public update(dt: number, time: number, phase: 'none' | 'warning' | 'red'): void {
    if (phase === 'none') {
      this.root.position.y += (-14 - this.root.position.y) * Math.min(1, dt * 6);
      if (this.root.position.y < -12) this.root.visible = false;
      this.laserLeft.visible = false;
      this.laserRight.visible = false;
      return;
    }

    const wasHidden = !this.root.visible;
    this.root.visible = true;
    if (wasHidden) {
      this.headYaw = phase === 'red' ? 0 : Math.PI;
    }
    this.root.position.y += (0 - this.root.position.y) * Math.min(1, dt * 8.5);

    const targetYaw = phase === 'red' ? 0 : Math.PI;
    this.headYaw += (targetYaw - this.headYaw) * Math.min(1, dt * 11);
    this.headGroup.rotation.y = this.headYaw;

    if (phase === 'warning') {
      this.eyeMat.color.setHex(0xfacc15);
      this.laserLeft.visible = false;
      this.laserRight.visible = false;
    } else {
      this.eyeMat.color.setHex(0xef4444);
      this.laserLeft.visible = true;
      this.laserRight.visible = true;
      const sweep = Math.sin(time * 7) * 0.14;
      this.laserLeft.rotation.z = sweep;
      this.laserRight.rotation.z = -sweep;
    }
  }
}
