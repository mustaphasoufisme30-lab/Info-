import type { NiveauClasse } from '../types';

export type Game1Phase = 'menu' | 'hardware' | 'network' | 'summary' | 'gameover';

export type HardwarePartId = 'cpu' | 'ram' | 'ssd' | 'gpu' | 'psu';

export interface HardwarePartDef {
  id: HardwarePartId;
  name: string;
  shortName: string;
  specByLevel: Record<NiveauClasse, string>;
  slotLabel: string;
  powerWatts: number;
  thermalC: number;
  accentColor: string;
  installFact: string;
  /** Required earlier component id for strict 3APIC compatibility/safety checks (optional) */
  recommendedAfter?: HardwarePartId;
}

export interface HardwareSlotDef {
  id: HardwarePartId;
  label: string;
  socketSpec: string;
  /** Isometric SVG center coordinates inside viewBox 0 0 820 480 */
  cx: number;
  cy: number;
  polygon: string;
}

export const HARDWARE_PARTS: HardwarePartDef[] = [
  {
    id: 'psu',
    name: 'Alimentation (PSU)',
    shortName: 'PSU',
    specByLevel: {
      '1APIC': 'Fournit l’énergie (500W)',
      '2APIC': 'Bloc ATX 550W · 80+ Bronze',
      '3APIC': 'Rail +12V · 650W modulaire',
    },
    slotLabel: 'Baie d’alimentation ATX 24 broches',
    powerWatts: 0,
    thermalC: 4,
    accentColor: '#F59E0B',
    installFact: 'L’alimentation (PSU) convertit le courant alternatif en courant continu stabilisé.',
  },
  {
    id: 'cpu',
    name: 'Processeur (CPU)',
    shortName: 'CPU',
    specByLevel: {
      '1APIC': 'Le cerveau du PC (cœurs)',
      '2APIC': '6 cœurs · 4,0 GHz · LGA',
      '3APIC': '65W TDP · Pâte thermique requise',
    },
    slotLabel: 'Socket CPU LGA',
    powerWatts: 65,
    thermalC: 18,
    accentColor: '#3B82F6',
    installFact: 'Le processeur exécute les instructions et chauffe vite : le ventirad dissipe la chaleur.',
  },
  {
    id: 'ram',
    name: 'Mémoire vive (RAM)',
    shortName: 'RAM',
    specByLevel: {
      '1APIC': 'Mémoire rapide (temporaire)',
      '2APIC': '16 Go DDR4 · Dual-Channel',
      '3APIC': 'DIMM 288 broches · Détrompeur',
    },
    slotLabel: 'Emplacements DIMM (RAM)',
    powerWatts: 12,
    thermalC: 5,
    accentColor: '#10B981',
    installFact: 'La RAM stocke temporairement les programmes ouverts. Elle se vide à l’extinction.',
  },
  {
    id: 'ssd',
    name: 'Stockage (SSD)',
    shortName: 'SSD',
    specByLevel: {
      '1APIC': 'Disque rapide (permanent)',
      '2APIC': '512 Go NVMe · M.2 2280',
      '3APIC': 'PCIe 4.0 · 5 000 Mo/s',
    },
    slotLabel: 'Port M.2 NVMe',
    powerWatts: 8,
    thermalC: 6,
    accentColor: '#14B8A6',
    installFact: 'Le SSD conserve les fichiers et le système d’exploitation même sans électricité.',
  },
  {
    id: 'gpu',
    name: 'Carte graphique (GPU)',
    shortName: 'GPU',
    specByLevel: {
      '1APIC': 'Affiche les images & 3D',
      '2APIC': '8 Go VRAM · Port PCIe x16',
      '3APIC': '180W · PCIe x16 renforcé',
    },
    slotLabel: 'Port PCIe x16',
    powerWatts: 180,
    thermalC: 22,
    accentColor: '#8B5CF6',
    installFact: 'La carte graphique calcule des millions de pixels en parallèle pour les jeux et la vidéo.',
  },
];

export const HARDWARE_SLOTS: HardwareSlotDef[] = [
  {
    id: 'cpu',
    label: 'Socket CPU',
    socketSpec: 'LGA · 65W',
    cx: 390,
    cy: 175,
    polygon: '340,175 390,145 440,175 390,205',
  },
  {
    id: 'ram',
    label: 'Slots DIMM (RAM)',
    socketSpec: 'DDR4 · 288 pins',
    cx: 495,
    cy: 215,
    polygon: '445,205 510,165 552,190 487,230',
  },
  {
    id: 'ssd',
    label: 'Port M.2 NVMe',
    socketSpec: 'NVMe · 2280',
    cx: 330,
    cy: 255,
    polygon: '275,250 355,202 385,220 305,268',
  },
  {
    id: 'gpu',
    label: 'Port PCIe x16',
    socketSpec: 'PCIe x16 · 180W',
    cx: 410,
    cy: 300,
    polygon: '310,310 465,218 510,244 355,336',
  },
  {
    id: 'psu',
    label: 'Port ATX / PSU',
    socketSpec: 'ATX 24 broches',
    cx: 215,
    cy: 205,
    polygon: '155,205 220,166 275,199 210,238',
  },
];

export interface SlotAttemptEvaluation {
  ok: boolean;
  partId: HardwarePartId;
  slotId: HardwarePartId;
  spark: boolean;
  title: string;
  diagnostic: string;
  tempDelta: number;
  stabilityDelta: number;
}

const WRONG_SLOT_DIAGNOSTICS: Record<string, { title: string; diagnostic: string; tempDelta: number; stabilityDelta: number }> = {
  'cpu:ram': {
    title: 'Incompatibilité mécanique !',
    diagnostic: 'Le processeur (carré LGA) ne rentre pas dans les rails fins DIMM réservés à la RAM.',
    tempDelta: 12,
    stabilityDelta: -10,
  },
  'cpu:gpu': {
    title: 'Court-circuit PCIe !',
    diagnostic: 'Un processeur ne se branche jamais sur le port graphique PCIe x16. Utilise le socket CPU au centre.',
    tempDelta: 15,
    stabilityDelta: -12,
  },
  'cpu:ssd': {
    title: 'Socket incompatible !',
    diagnostic: 'Le port M.2 NVMe est conçu pour le stockage ultra-rapide, pas pour le processeur principal.',
    tempDelta: 10,
    stabilityDelta: -8,
  },
  'cpu:psu': {
    title: 'Risque électrique grave !',
    diagnostic: 'Brancher le CPU sur l’arrivée d’alimentation ATX le détruirait instantanément.',
    tempDelta: 18,
    stabilityDelta: -15,
  },
  'ram:cpu': {
    title: 'Broches endommagées !',
    diagnostic: 'La barrette RAM (DDR) possède un détrompeur linéaire et ne va jamais dans le socket CPU.',
    tempDelta: 12,
    stabilityDelta: -10,
  },
  'ram:gpu': {
    title: 'Mauvais bus mémoire !',
    diagnostic: 'Le port PCIe x16 est réservé aux cartes d’extension (GPU), pas aux barrettes de RAM.',
    tempDelta: 9,
    stabilityDelta: -8,
  },
  'ram:ssd': {
    title: 'Format DDR incompatible !',
    diagnostic: 'Le slot M.2 accueille un SSD NVMe, pas une barrette mémoire vive DIMM.',
    tempDelta: 8,
    stabilityDelta: -8,
  },
  'ram:psu': {
    title: 'Surtension détectée !',
    diagnostic: 'Le connecteur ATX 24 broches fournit la puissance électrique, pas l’accès mémoire RAM.',
    tempDelta: 15,
    stabilityDelta: -12,
  },
  'gpu:cpu': {
    title: 'Incompatibilité physique !',
    diagnostic: 'La carte graphique exige un port long PCIe x16 renforcé, pas le socket carré du processeur.',
    tempDelta: 14,
    stabilityDelta: -12,
  },
  'gpu:ram': {
    title: 'Surchauffe & blocage !',
    diagnostic: 'Le GPU tire 180W et utilise le bus PCIe x16 : impossible de le glisser dans un slot RAM.',
    tempDelta: 12,
    stabilityDelta: -10,
  },
  'gpu:ssd': {
    title: 'Bande passante insuffisante !',
    diagnostic: 'Le slot M.2 (x4) n’est pas renforcé pour le poids et la puissance d’une carte graphique PCIe x16.',
    tempDelta: 10,
    stabilityDelta: -8,
  },
  'gpu:psu': {
    title: 'Court-circuit d’alimentation !',
    diagnostic: 'Ne force pas la carte graphique dans le port ATX 24 broches. Installe-la sur le port PCIe x16.',
    tempDelta: 16,
    stabilityDelta: -14,
  },
  'ssd:cpu': {
    title: 'Mauvais connecteur !',
    diagnostic: 'Le SSD M.2 NVMe se visse horizontalement sur le port M.2, pas sur le socket CPU.',
    tempDelta: 8,
    stabilityDelta: -7,
  },
  'ssd:ram': {
    title: 'Format M.2 incompatible !',
    diagnostic: 'Un SSD stocke les données durablement via M.2 NVMe, pas dans les emplacements DIMM de la RAM.',
    tempDelta: 8,
    stabilityDelta: -7,
  },
  'ssd:gpu': {
    title: 'Longueur PCIe non adaptée !',
    diagnostic: 'Bien que le NVMe utilise PCIe, le port x16 est réservé ici à la carte graphique. Vise le port M.2.',
    tempDelta: 6,
    stabilityDelta: -6,
  },
  'ssd:psu': {
    title: 'Erreur de tension !',
    diagnostic: 'Le connecteur ATX 24 broches alimente la carte mère entière, pas directement le SSD M.2.',
    tempDelta: 14,
    stabilityDelta: -10,
  },
  'psu:cpu': {
    title: 'Surchauffe critique !',
    diagnostic: 'Le bloc d’alimentation (PSU) ne va pas sur le socket CPU. Branche-le sur le connecteur ATX 24 broches.',
    tempDelta: 18,
    stabilityDelta: -15,
  },
  'psu:ram': {
    title: 'Court-circuit DIMM !',
    diagnostic: 'Les slots RAM ne reçoivent jamais le câble principal ATX. Utilise la baie d’alimentation.',
    tempDelta: 14,
    stabilityDelta: -12,
  },
  'psu:ssd': {
    title: 'Connecteur incorrect !',
    diagnostic: 'Le port M.2 est prévu pour un SSD compact, pas pour le bloc d’alimentation ATX.',
    tempDelta: 12,
    stabilityDelta: -10,
  },
  'psu:gpu': {
    title: 'Polarité inversée !',
    diagnostic: 'Le bloc d’alimentation se raccorde au connecteur ATX 24 broches sur le bord gauche.',
    tempDelta: 15,
    stabilityDelta: -12,
  },
};

export function evaluateHardwareSlotAttempt(input: {
  partId: HardwarePartId;
  slotId: HardwarePartId;
  installedParts: HardwarePartId[];
  level: NiveauClasse;
}): SlotAttemptEvaluation {
  const part = HARDWARE_PARTS.find((p) => p.id === input.partId) ?? HARDWARE_PARTS[0];

  if (input.installedParts.includes(input.partId)) {
    return {
      ok: false,
      partId: input.partId,
      slotId: input.slotId,
      spark: false,
      title: 'Déjà installé',
      diagnostic: `${part.name} est déjà en place sur la carte mère.`,
      tempDelta: 0,
      stabilityDelta: 0,
    };
  }

  if (input.partId === input.slotId) {
    // On 3APIC, warn gently about installing GPU before PSU, but allow with thermal note
    const powerWarning =
      input.level === '3APIC' &&
      input.partId === 'gpu' &&
      !input.installedParts.includes('psu');

    return {
      ok: true,
      partId: input.partId,
      slotId: input.slotId,
      spark: false,
      title: powerWarning ? 'Installé — pense au PSU !' : `${part.shortName} connecté !`,
      diagnostic: powerWarning
        ? 'Carte graphique fixée sur PCIe x16. N’oublie pas d’installer l’alimentation (PSU) avant le démarrage.'
        : part.installFact,
      tempDelta: powerWarning ? 6 : -3,
      stabilityDelta: powerWarning ? 0 : 4,
    };
  }

  const key = `${input.partId}:${input.slotId}`;
  const info = WRONG_SLOT_DIAGNOSTICS[key] ?? {
    title: 'Emplacement incompatible !',
    diagnostic: `${part.name} doit être installé dans : ${part.slotLabel}.`,
    tempDelta: 10,
    stabilityDelta: -8,
  };

  // Level difficulty multiplier: 3APIC penalizes thermal/compatibility mistakes harder
  const mult = input.level === '3APIC' ? 1.25 : input.level === '2APIC' ? 1.0 : 0.8;

  return {
    ok: false,
    partId: input.partId,
    slotId: input.slotId,
    spark: true,
    title: info.title,
    diagnostic: info.diagnostic,
    tempDelta: Math.round(info.tempDelta * mult),
    stabilityDelta: Math.round(info.stabilityDelta * mult),
  };
}

export function getHardwareOrderHint(level: NiveauClasse): string {
  if (level === '1APIC') {
    return 'Glisse ou touche un composant, puis touche son emplacement sur la carte mère.';
  }
  if (level === '2APIC') {
    return 'Respecte les formats (LGA, DIMM, M.2 NVMe, PCIe x16, ATX) pour éviter les étincelles.';
  }
  return 'Mode 3APIC : installe le PSU avant la charge GPU et surveille la température (< 85 °C).';
}

/* ============================================================
   PHASE B: OS & NETWORK LAB
   ============================================================ */

export interface NetworkNode {
  id: string;
  label: string;
  role: string;
  x: number;
  y: number;
  kind: 'client' | 'switch' | 'router' | 'dns' | 'isp' | 'server' | 'broken';
}

export interface NetworkEdge {
  from: string;
  to: string;
  latencyMs: number;
  label?: string;
}

export interface NetworkProtocolMatch {
  id: string;
  term: string;
  answer: string;
  example: string;
  explanation: string;
}

export interface MalwarePopupDef {
  id: string;
  title: string;
  threatType: string;
  warning: string;
  remediation: string;
}

export interface NetworkLabConfig {
  level: NiveauClasse;
  missionTitle: string;
  missionGoal: string;
  startNodeId: string;
  targetNodeId: string;
  optimalLatencyMs: number;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  matches: NetworkProtocolMatch[];
  malwareQueue: MalwarePopupDef[];
  stabilityDrainPerPopupPerSec: number;
}

export function getNetworkLabConfig(level: NiveauClasse): NetworkLabConfig {
  if (level === '1APIC') {
    return {
      level,
      missionTitle: 'Mission LAN de l’école',
      missionGoal: 'Achemine le paquet du PC Client vers le Serveur Web en passant par le Switch et le Routeur.',
      startNodeId: 'pc',
      targetNodeId: 'web',
      optimalLatencyMs: 14,
      nodes: [
        { id: 'pc', label: 'PC Élève', role: 'Source', x: 95, y: 185, kind: 'client' },
        { id: 'sw', label: 'Switch LAN', role: 'Réseau local', x: 280, y: 185, kind: 'switch' },
        { id: 'rt', label: 'Routeur', role: 'Passerelle', x: 470, y: 185, kind: 'router' },
        { id: 'dns', label: 'Serveur DNS', role: 'Détour', x: 470, y: 78, kind: 'dns' },
        { id: 'web', label: 'Serveur Web', role: 'Destination', x: 675, y: 185, kind: 'server' },
      ],
      edges: [
        { from: 'pc', to: 'sw', latencyMs: 2, label: 'RJ45' },
        { from: 'sw', to: 'rt', latencyMs: 4, label: 'LAN' },
        { from: 'sw', to: 'dns', latencyMs: 12, label: 'Lent' },
        { from: 'dns', to: 'rt', latencyMs: 9 },
        { from: 'rt', to: 'web', latencyMs: 8, label: 'WAN' },
      ],
      matches: [
        {
          id: 'ip',
          term: 'Adresse IP',
          answer: 'Identifie un appareil sur le réseau',
          example: '192.168.1.10',
          explanation: 'Comme une adresse postale, l’IP permet de savoir où envoyer les données.',
        },
        {
          id: 'dns',
          term: 'DNS',
          answer: 'Traduit un nom de site en adresse IP',
          example: 'ecole.ma → 45.12.8.4',
          explanation: 'Le DNS évite de retenir des suites de chiffres compliquées.',
        },
        {
          id: 'dhcp',
          term: 'DHCP',
          answer: 'Attribue les adresses IP automatiquement',
          example: 'Bail IP automatique',
          explanation: 'Dès qu’un PC se connecte au Wi-Fi, le serveur DHCP lui prête une IP.',
        },
      ],
      malwareQueue: [
        {
          id: 'mw_1',
          title: 'Adware.Popup',
          threatType: 'Publicité suspecte',
          warning: 'Une fenêtre réclame un clic pour « accélérer ton PC ».',
          remediation: 'Fermer & mettre en quarantaine',
        },
        {
          id: 'mw_2',
          title: 'USB.AutoRun',
          threatType: 'Clé USB infectée',
          warning: 'Exécution automatique inconnue détectée au port USB.',
          remediation: 'Bloquer & analyser',
        },
      ],
      stabilityDrainPerPopupPerSec: 1.5,
    };
  }

  if (level === '2APIC') {
    return {
      level,
      missionTitle: 'Topologie étoile & passerelle WAN',
      missionGoal: 'Choisis le chemin le plus rapide via la Fibre Optique en évitant le relais congestionné.',
      startNodeId: 'pc',
      targetNodeId: 'web',
      optimalLatencyMs: 21,
      nodes: [
        { id: 'pc', label: 'PC Labo', role: 'Source', x: 85, y: 185, kind: 'client' },
        { id: 'sw', label: 'Switch Étoile', role: 'Concentrateur', x: 245, y: 185, kind: 'switch' },
        { id: 'wifi', label: 'Relais Wi-Fi', role: 'Congestionné', x: 425, y: 78, kind: 'router' },
        { id: 'fiber', label: 'Passerelle Fibre', role: 'Haut débit', x: 425, y: 270, kind: 'isp' },
        { id: 'rt', label: 'Routeur WAN', role: 'Interconnexion', x: 560, y: 185, kind: 'router' },
        { id: 'web', label: 'Serveur École', role: 'Destination', x: 705, y: 185, kind: 'server' },
      ],
      edges: [
        { from: 'pc', to: 'sw', latencyMs: 2, label: 'Cat6' },
        { from: 'sw', to: 'wifi', latencyMs: 24, label: '24ms' },
        { from: 'wifi', to: 'rt', latencyMs: 18, label: '18ms' },
        { from: 'sw', to: 'fiber', latencyMs: 5, label: '5ms' },
        { from: 'fiber', to: 'rt', latencyMs: 6, label: '6ms' },
        { from: 'rt', to: 'web', latencyMs: 8, label: '8ms' },
      ],
      matches: [
        {
          id: 'ip',
          term: 'IP privée',
          answer: 'Utilisée uniquement dans le réseau local (LAN)',
          example: '192.168.10.25',
          explanation: 'Les adresses 192.168.x.x ne circulent pas directement sur Internet.',
        },
        {
          id: 'gw',
          term: 'Passerelle',
          answer: 'Routeur qui fait sortir le trafic vers Internet',
          example: '192.168.10.1',
          explanation: 'Sans passerelle par défaut, le PC reste isolé dans le LAN.',
        },
        {
          id: 'dhcp',
          term: 'DHCP',
          answer: 'Distribue IP, masque et passerelle',
          example: 'Serveur d’adressage',
          explanation: 'Il évite les conflits d’adresses IP entre deux ordinateurs.',
        },
        {
          id: 'dns',
          term: 'DNS',
          answer: 'Résout les noms de domaine en IP',
          example: '8.8.8.8 / 1.1.1.1',
          explanation: 'Les serveurs DNS publics traduisent les URL rapidement.',
        },
      ],
      malwareQueue: [
        {
          id: 'mw_1',
          title: 'Phishing.WinPrize',
          threatType: 'Hameçonnage',
          warning: 'Faux message : « Tu as gagné un téléphone, entre ton mot de passe ! »',
          remediation: 'Supprimer & signaler',
        },
        {
          id: 'mw_2',
          title: 'Spyware.KeyLog',
          threatType: 'Logiciel espion',
          warning: 'Un programme tente d’enregistrer tes touches clavier.',
          remediation: 'Isoler immédiatement',
        },
        {
          id: 'mw_3',
          title: 'Macro.Inconnue',
          threatType: 'Pièce jointe douteuse',
          warning: 'Un fichier .docm externe tente d’exécuter un script.',
          remediation: 'Quarantaine',
        },
      ],
      stabilityDrainPerPopupPerSec: 2.1,
    };
  }

  return {
    level,
    missionTitle: 'Optimisation de latence WAN & dépannage',
    missionGoal: 'Évite le nœud en panne et le tunnel saturé pour atteindre le serveur avec une latence minimale (23 ms).',
    startNodeId: 'pc',
    targetNodeId: 'web',
    optimalLatencyMs: 23,
    nodes: [
      { id: 'pc', label: 'PC Admin', role: 'Source', x: 80, y: 185, kind: 'client' },
      { id: 'sw', label: 'Switch Cœur', role: 'LAN 10G', x: 225, y: 185, kind: 'switch' },
      { id: 'bad', label: 'Routeur HS', role: 'Panne lien', x: 385, y: 78, kind: 'broken' },
      { id: 'isp1', label: 'FAI A (Cuivre)', role: 'Latence élevée', x: 385, y: 185, kind: 'router' },
      { id: 'isp2', label: 'FAI B (Fibre)', role: 'Optimale', x: 385, y: 292, kind: 'isp' },
      { id: 'dns', label: 'Relais Edge', role: 'Routage WAN', x: 555, y: 235, kind: 'dns' },
      { id: 'web', label: 'DataCenter', role: 'Destination', x: 705, y: 185, kind: 'server' },
    ],
    edges: [
      { from: 'pc', to: 'sw', latencyMs: 1, label: '1ms' },
      { from: 'sw', to: 'bad', latencyMs: 99, label: 'HS' },
      { from: 'sw', to: 'isp1', latencyMs: 28, label: '28ms' },
      { from: 'isp1', to: 'web', latencyMs: 25, label: '25ms' },
      { from: 'sw', to: 'isp2', latencyMs: 6, label: '6ms' },
      { from: 'isp2', to: 'dns', latencyMs: 9, label: '9ms' },
      { from: 'dns', to: 'web', latencyMs: 7, label: '7ms' },
      { from: 'isp2', to: 'isp1', latencyMs: 14, label: '14ms' },
    ],
    matches: [
      {
        id: 'dhcp',
        term: 'DHCP (DORA)',
        answer: 'Attribution dynamique Discover/Offer/Request/Ack',
        example: 'Bail 24h',
        explanation: 'Automatise la configuration réseau (IP, masque, passerelle, DNS).',
      },
      {
        id: 'dns',
        term: 'DNS (port 53)',
        answer: 'Résolution hiérarchique nom ↔ adresse IP',
        example: 'A / AAAA record',
        explanation: 'Indispensable avant toute connexion HTTP/HTTPS par nom de domaine.',
      },
      {
        id: 'mask',
        term: 'Masque /24',
        answer: 'Sépare la partie réseau et la partie hôte',
        example: '255.255.255.0',
        explanation: 'Permet de savoir si une IP est dans le même sous-réseau local.',
      },
      {
        id: 'ping',
        term: 'ICMP / Ping',
        answer: 'Mesure la latence aller-retour (RTT)',
        example: '23 ms',
        explanation: 'Outil clé pour diagnostiquer une coupure ou un délai réseau excessif.',
      },
    ],
    malwareQueue: [
      {
        id: 'mw_1',
        title: 'Trojan.FakeUpdate',
        threatType: 'Cheval de Troie',
        warning: 'Tentative de modification du fichier hosts DNS détectée !',
        remediation: 'Bloquer & restaurer',
      },
      {
        id: 'mw_2',
        title: 'Ransom.LockDemo',
        threatType: 'Rançongiciel',
        warning: 'Chiffrement suspect détecté sur un dossier partagé.',
        remediation: 'Couper & neutraliser',
      },
      {
        id: 'mw_3',
        title: 'DDoS.FloodPing',
        threatType: 'Saturation réseau',
        warning: 'Rafale anormale de requêtes ICMP sur le port WAN.',
        remediation: 'Filtrer pare-feu',
      },
      {
        id: 'mw_4',
        title: 'MITM.ARP_Spoof',
        threatType: 'Usurpation ARP',
        warning: 'Conflit de passerelle détecté sur le segment local.',
        remediation: 'Protéger passerelle',
      },
    ],
    stabilityDrainPerPopupPerSec: 2.7,
  };
}

export function findNetworkEdge(
  edges: NetworkEdge[],
  fromId: string,
  toId: string
): NetworkEdge | null {
  return (
    edges.find(
      (e) =>
        (e.from === fromId && e.to === toId) || (e.from === toId && e.to === fromId)
    ) ?? null
  );
}

export function computePathLatencyMs(config: NetworkLabConfig, pathIds: string[]): number {
  let sum = 0;
  for (let i = 0; i < pathIds.length - 1; i++) {
    const edge = findNetworkEdge(config.edges, pathIds[i], pathIds[i + 1]);
    if (!edge) return Infinity;
    sum += edge.latencyMs;
  }
  return sum;
}

export interface RouteStepResult {
  accepted: boolean;
  reachedTarget: boolean;
  brokenNode: boolean;
  latencyAdded: number;
  message: string;
}

export function evaluateNetworkStep(
  config: NetworkLabConfig,
  currentPath: string[],
  nextNodeId: string
): RouteStepResult {
  const lastId = currentPath[currentPath.length - 1];
  const node = config.nodes.find((n) => n.id === nextNodeId);
  if (!node) {
    return {
      accepted: false,
      reachedTarget: false,
      brokenNode: false,
      latencyAdded: 0,
      message: 'Nœud inconnu.',
    };
  }
  if (currentPath.includes(nextNodeId)) {
    return {
      accepted: false,
      reachedTarget: false,
      brokenNode: false,
      latencyAdded: 0,
      message: 'Boucle détectée ! Choisis un nouveau nœud vers la destination.',
    };
  }
  if (node.kind === 'broken') {
    return {
      accepted: false,
      reachedTarget: false,
      brokenNode: true,
      latencyAdded: 0,
      message: `${node.label} est hors service (lien coupé). Emprunte un chemin alternatif !`,
    };
  }

  const edge = findNetworkEdge(config.edges, lastId, nextNodeId);
  if (!edge) {
    return {
      accepted: false,
      reachedTarget: false,
      brokenNode: false,
      latencyAdded: 0,
      message: `Aucun câble direct entre ce nœud et ${node.label}.`,
    };
  }

  const reachedTarget = nextNodeId === config.targetNodeId;
  return {
    accepted: true,
    reachedTarget,
    brokenNode: false,
    latencyAdded: edge.latencyMs,
    message: reachedTarget
      ? `Paquet livré à ${node.label} !`
      : `Paquet relayé vers ${node.label} (+${edge.latencyMs} ms).`,
  };
}

export function computeGame1FinalScore(input: {
  hardwareMistakes: number;
  routeLatencyMs: number;
  optimalLatencyMs: number;
  correctMatches: number;
  totalMatches: number;
  malwareCleared: number;
  totalMalware: number;
  stabilityPercent: number;
}): {
  score: number;
  percent: number;
  stars: 1 | 2 | 3;
} {
  const hwScore = Math.max(20, 40 - input.hardwareMistakes * 6);
  const latencyPenalty =
    Number.isFinite(input.routeLatencyMs) && input.routeLatencyMs > input.optimalLatencyMs
      ? Math.min(12, Math.round((input.routeLatencyMs - input.optimalLatencyMs) / 2))
      : 0;
  const routeScore = Math.max(10, 25 - latencyPenalty);
  const matchScore =
    input.totalMatches > 0
      ? Math.round((input.correctMatches / input.totalMatches) * 20)
      : 0;
  const secScore =
    input.totalMalware > 0
      ? Math.round((input.malwareCleared / input.totalMalware) * 15)
      : 15;

  const stabilityBonus = input.stabilityPercent >= 80 ? 5 : 0;
  const raw = hwScore + routeScore + matchScore + secScore + stabilityBonus;
  const percent = Math.max(0, Math.min(100, raw));
  const stars: 1 | 2 | 3 = percent >= 85 ? 3 : percent >= 65 ? 2 : 1;

  return {
    score: percent,
    percent,
    stars,
  };
}
