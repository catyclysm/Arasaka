// In-world content. All copy is original fan writing set in the Cyberpunk 2077 universe.

export const DIVISIONS = [
  {
    id: 'security', idx: '033', jp: '警備', name: 'Security',
    title: ['Security'], split: ['SE—CU—', 'RI——TY'],
    loop: 'security',
    lines: 'Private armies, executive protection and city-scale surveillance.',
    lines2: 'Forty-one cities sleep because we do not.',
    lead: 'Arasaka Security is the largest private military and protection contractor on Earth and in orbit. We guard heads of state, megabuilding districts and the data that keeps them standing.',
    stats: [['Personnel', '1.2M'], ['Cities', '41'], ['Incident response', '< 90 S']],
    caps: [
      ['Executive Protection', 'Close-protection details with chrome-integrated threat prediction and sub-second extraction.'],
      ['Urban Enforcement', 'Contracted policing for megabuildings, districts and entire municipal grids.'],
      ['Counter-Netrunning', 'Black ICE deployment, trace-back and neutralisation of hostile intrusion.'],
      ['Facility Hardening', 'Turrets, sentry drones and biometric perimeters, installed and monitored 24/7.'],
    ],
    related: ['kenshin', 'masamune', 'ice'],
    sidebar: ['Conscious', 'Subconscious', 'Superconscious'],
  },
  {
    id: 'aerospace', idx: '034', jp: '航空宇宙', name: 'Aerospace',
    title: ['Aerospace'], split: ['AE—RO—', 'SPA——CE'],
    loop: 'aerospace',
    lines: 'Aerodynes, orbital lift and the Crystal Palace corridor.',
    lines2: 'Above the weather. Above the law of gravity.',
    lead: 'From short-hop AVs over Night City to heavy lift into low orbit, Arasaka Aerospace moves people, cargo and force wherever the company needs them.',
    stats: [['AV fleet', '18,400'], ['Orbital stations', '7'], ['Launches / yr', '2,210']],
    caps: [
      ['Aerodyne Fleet', 'Armoured AVs for executive transport, rapid response and urban logistics.'],
      ['Orbital Lift', 'Mass drivers and reusable lifters servicing the high-orbit corridor.'],
      ['Station Operations', 'Habitat, research and security operations aboard company stations.'],
      ['Air Dominance', 'Interceptor drones and air-defence grids for contracted airspace.'],
    ],
    related: ['excalibur', 'optic', 'ice'],
    sidebar: ['Low orbit', 'High orbit', 'Lagrange'],
  },
  {
    id: 'banking', idx: '035', jp: '金融', name: 'Banking',
    title: ['Banking'], split: ['BA—NK—', 'IN——G'],
    loop: 'banking',
    lines: 'Arasaka Bank and the eurodollar clearing network.',
    lines2: 'Every transaction is a promise. We keep ours.',
    lead: 'Arasaka Bank clears more eurodollar volume than any institution on the Pacific Rim, with vaults that are shielded against both physical and digital intrusion.',
    stats: [['Assets under custody', '€$ 9.4T'], ['Branches', '3,800'], ['Uptime', '99.9997%']],
    caps: [
      ['Corporate Banking', 'Treasury, lending and settlement for the Pacific Rim’s largest firms.'],
      ['Private Vaults', 'Physical and data vaults sealed with quantum-keyed biometrics.'],
      ['Market Infrastructure', 'Low-latency clearing and the AK-1 settlement chain.'],
      ['Risk Intelligence', 'Predictive models that price political, corporate and street risk.'],
    ],
    related: ['ice', 'optic', 'replicator'],
    sidebar: ['Custody', 'Clearing', 'Capital'],
  },
  {
    id: 'manufacturing', idx: '036', jp: '製造', name: 'Manufacturing',
    title: ['Manufacturing'], split: ['MA—NU—', 'FA——CT'],
    loop: 'manufacturing',
    lines: 'Arms, cyberware and heavy industry at planetary scale.',
    lines2: 'Built in Kyoto. Proven everywhere else.',
    lead: 'Arasaka Industrial runs automated foundries across three continents and builds the weapons, cyberware and machines that carry the Arasaka mark.',
    stats: [['Foundries', '64'], ['Units / day', '410K'], ['Automation', '97%']],
    caps: [
      ['Smart Weapons', 'Ballistics with neural-link targeting and adaptive munitions.'],
      ['Cyberware', 'Optics, neural processors and combat implants, built to Arasaka tolerance.'],
      ['Heavy Industry', 'Construction mechs, foundry automation and orbital fabrication.'],
      ['Supply Integrity', 'End-to-end verified components with tamper-evident logistics.'],
    ],
    related: ['replicator', 'masamune', 'kenshin'],
    sidebar: ['Forge', 'Assemble', 'Deploy'],
  },
  {
    id: 'relic', idx: '037', jp: '生命工学', name: 'Relic / Biotech',
    title: ['Relic'], split: ['RE—LI—', 'C——BIO'],
    loop: 'relic',
    lines: 'Soulkiller, Mikoshi and the Secure Your Soul programme.',
    lines2: 'Death is a solvable engineering problem.',
    lead: 'The Relic programme engrams human consciousness and preserves it in Mikoshi, Arasaka’s most protected data fortress. Immortality, available by invitation.',
    stats: [['Engrams stored', 'CLASSIFIED'], ['Mikoshi uptime', '100%'], ['Programme', 'SECURE YOUR SOUL']],
    caps: [
      ['Engram Capture', 'Full neural mapping and transfer through the Soulkiller protocol.'],
      ['Mikoshi Storage', 'Sovereign-grade data fortress for preserved consciousness.'],
      ['Relic Biochips', 'Experimental carriers for engram-to-host integration.'],
      ['Neural Medicine', 'Repair, augmentation and extension of the human nervous system.'],
    ],
    related: ['ice', 'optic', 'replicator'],
    sidebar: ['Capture', 'Preserve', 'Return'],
  },
];

export const PRODUCTS = [
  {
    id: 'optic', name: 'Ocular Array Mk.IV', code: 'AOA-4', cat: 'Cyberware', jp: '眼球拡張', model: 'optic',
    blurb: 'Kiroshi-pattern optical replacement with threat overlay and 40× zoom.',
    specs: [['Zoom', '40× optical'], ['Spectrum', 'IR / UV / EM'], ['Latency', '0.8 ms'], ['Overlay', 'Threat-ID v9'], ['Neural link', 'Arasaka NL-3'], ['Humanity cost', 'Low'], ['Clearance', 'Corporate']],
  },
  {
    id: 'kenshin', name: 'JKE-X2 Kenshin', code: 'JKE-X2', cat: 'Weapons', jp: '拳銃', model: 'pistol',
    blurb: 'Smart pistol with linked target lock and self-guiding rounds.',
    specs: [['Class', 'Smart pistol'], ['Calibre', '9 mm guided'], ['Magazine', '14'], ['Lock time', '0.35 s'], ['Link', 'Smart-link required'], ['Mass', '1.1 kg'], ['Clearance', 'Security']],
  },
  {
    id: 'masamune', name: 'HJSH-18 Masamune', code: 'HJSH-18', cat: 'Weapons', jp: '突撃銃', model: 'rifle',
    blurb: 'Rapid-fire assault rifle, standard issue for Arasaka strike teams.',
    specs: [['Class', 'Assault rifle'], ['Rate of fire', '900 RPM'], ['Magazine', '30'], ['Range', '450 m'], ['Optics', 'Integrated ISO'], ['Mass', '3.4 kg'], ['Clearance', 'Security']],
  },
  {
    id: 'excalibur', name: 'Rayfield Excalibur', code: 'RF-EXC', cat: 'Vehicles', jp: '高級車', model: 'excalibur',
    blurb: 'Armoured executive hyper-sedan in Arasaka livery, built by Rayfield for the corporate fleet.',
    specs: [['Class', 'Executive hyper-sedan'], ['Builder', 'Rayfield // Arasaka fleet'], ['Drivetrain', 'Quad-motor electric'], ['0–100 km/h', '2.9 s'], ['Armour', 'Ceramic composite IV'], ['Seats', '2 + 2'], ['Clearance', 'Executive']],
  },
  {
    id: 'replicator', name: 'Arasaka Replicator', code: 'MSF18', cat: 'Fabrication', jp: '複製機', model: 'replicator',
    blurb: 'Sealed molecular fabricator that prints arms, chrome and spare parts on demand.',
    specs: [['Class', 'Additive fabricator'], ['Build volume', '900 × 600 × 400 mm'], ['Materials', 'Polymer / alloy / ceramic'], ['Resolution', '8 µm'], ['Interface', 'Arasaka TechOS'], ['Serial', 'MSF18F010'], ['Clearance', 'Corporate']],
  },
  {
    id: 'ice', name: 'Saburo Protocol ICE', code: 'SP-BLK', cat: 'Security Systems', jp: '防壁', model: 'ice',
    blurb: 'Layered black ICE that traces, burns and holds hostile netrunners.',
    specs: [['Class', 'Black ICE'], ['Layers', '7 nested'], ['Trace', '< 3 s'], ['Countermeasure', 'Lethal'], ['Deployment', 'Subnet / Mikoshi'], ['Update cycle', 'Continuous'], ['Clearance', 'Classified']],
  },
];

export const PRODUCT_CATS = ['All', 'Weapons', 'Cyberware', 'Vehicles', 'Fabrication', 'Security Systems'];

export const NEWS = [
  { tag: 'Aerospace', date: '2077.11.21', title: 'Crystal Palace corridor opens to third-party lift', body: 'Seven partner carriers gain scheduled access to the high-orbit corridor under Arasaka traffic control.', loop: 'aerospace' },
  { tag: 'Security', date: '2077.11.14', title: 'Night City contract renewed through 2085', body: 'Arasaka Security will continue protecting City Center and the Corpo Plaza district for eight more years.', loop: 'security' },
  { tag: 'Relic', date: '2077.11.02', title: 'Secure Your Soul enters its next phase', body: 'Engram capture capacity in Mikoshi expands as the programme opens to a select group of new clients.', loop: 'relic' },
];

export const SUBSIDIARIES = [
  ['Arasaka Bank', 'FIN'], ['Tengu Aerospace', 'AER'], ['Higashi Dynamics', 'DEF'], ['Mikoshi Systems', 'DAT'],
  ['Tokogura Heavy', 'IND'], ['Yoritomo Biomed', 'BIO'], ['Kage Security', 'SEC'], ['Saburo Arms', 'WPN'],
];

// lat, lon in degrees. kind: 'asset' (company site) | 'hostile' (active intrusion)
export const NODES = [
  { id: 'tyo', name: 'Tokyo HQ', lat: 35.68, lon: 139.76, kind: 'asset', level: 'NOMINAL', load: 34, detail: 'Arasaka Tower Tokyo. Executive core, Saburo Protocol root.' },
  { id: 'nc', name: 'Night City Tower', lat: 35.37, lon: -120.85, kind: 'asset', level: 'ELEVATED', load: 71, detail: 'Corpo Plaza. West-coast command and Mikoshi relay.' },
  { id: 'kyo', name: 'Kyoto Foundry', lat: 35.01, lon: 135.77, kind: 'asset', level: 'NOMINAL', load: 22, detail: 'Arasaka Industrial. Weapons and cyberware production.' },
  { id: 'sgp', name: 'Singapore Vault', lat: 1.29, lon: 103.85, kind: 'asset', level: 'NOMINAL', load: 18, detail: 'Arasaka Bank clearing hub, Pacific Rim.' },
  { id: 'fra', name: 'Frankfurt Exchange', lat: 50.11, lon: 8.68, kind: 'asset', level: 'NOMINAL', load: 29, detail: 'EU settlement and Euro Bank liaison.' },
  { id: 'kour', name: 'Equatorial Lift', lat: 5.16, lon: -52.65, kind: 'asset', level: 'NOMINAL', load: 41, detail: 'Mass driver servicing the Crystal Palace corridor.' },
  { id: 'nyc', name: 'Hostile // NUSA-East', lat: 40.71, lon: -74.0, kind: 'hostile', level: 'INTRUSION', load: 88, detail: 'Sustained probing of Arasaka Bank subnets. Trace in progress.' },
  { id: 'ldn', name: 'Hostile // Blackwall edge', lat: 51.5, lon: -0.12, kind: 'hostile', level: 'INTRUSION', load: 93, detail: 'Rogue AI signature near the Blackwall. ICE engaged.' },
];
