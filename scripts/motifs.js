/* Illustrations du Synthétiseur. Chaque ligne suit les cinq cases d'une rangée,
 * de gauche à droite. Les objets retournés sont partagés et immuables. */
function sheet(name, labels) {
  return Object.fromEntries(labels.trim().split(/\s+/).map((label, index) =>
    [label, Object.freeze({ sheet: name, index })]));
}
const relic = sheet("relics",
  "coins credits chest key crystal " +
  "scroll pen letter book tablet " +
  "watch trophy medal crown ring " +
  "amulet orb skull stars ticket " +
  "gift dice cards mask idol");
const goods = sheet("goods",
  "health mana poison aid syringe " +
  "fruit bread meat meal mug " +
  "water liquor grain herb seed " +
  "wood steel ore leather fabric " +
  "rope backpack purse crate lantern");
const tech = sheet("tech",
  "forge gear tools drill shovel " +
  "pick trap battery chip headset " +
  "phone binoculars camera scanner compass " +
  "map cables core clockwork flask " +
  "sample fuel ammo grenade scope");
const parts = sheet("materials",
  "fang bone talon horn scale " +
  "blood organ mushroom resin clay " +
  "glass salt arrows cartridge charge " +
  "flare filter pills gauze ink " +
  "radio panel bucket wardrobe mirror");
const kit = sheet("supplies",
  "bolts dna fossil eye soul " +
  "candle sundial fishing pan saw " +
  "sewing pipes chain tent capsule " +
  "dewdrop mist luck vigor love " +
  "sandwich ham cake cheese noodles");
const arms = sheet("weapons",
  "sword greatsword katana rapier dagger " +
  "twins axe hammer mace spear " +
  "glaive scythe bow crossbow star " +
  "staff wand tome lyre whip " +
  "pistol rifle sniper cannon laser");
const gear = sheet("armor",
  "helm hood hat cap chest " +
  "plate leather cloak vest suit " +
  "robe uniform jacket shirt trousers " +
  "gauntlet gloves boots greaves shield " +
  "buckler belt earrings arm bracer");
const magic = sheet("powers",
  "fire ice lightning water stone " +
  "wind sun void stars portal " +
  "time eye halo heal soul " +
  "butterfly feather fist swords dagger " +
  "shield banner rune heart book");
const life = sheet("living",
  "wolf cat fox eagle horse " +
  "dragon egg tree ghost robot " +
  "knight slime roses plant chair " +
  "bed cottage castle shop tower " +
  "temple mill planet satellite island");
const travel = sheet("transport",
  "car truck tank bike steam " +
  "train wagon coach ship warship " +
  "boat submarine plane helicopter balloon " +
  "jetpack cruiser fighter battleship station " +
  "mecha portal engine turret drone");

// Les 36 dessins dédiés sont liés à l'identifiant, même après un tri, un renommage
// ou un changement de rang par le MJ. Un nouveau SSS suit les règles ordinaires.
const legend = sheet("legend",
  "VH-0044 IT-0104 VH-0056 VH-0057 SK-9236 SK-9349 " +
  "WP-0171 VH-0111 PR-0074 AR-0555 AR-0771 IT-10555 " +
  "IT-10695 IT-10771 IT-10776 IT-10779 SK-10867 VH-0186 " +
  "VH-0316 VH-0328 VH-0341 VH-0343 VH-0344 VH-0346 " +
  "VH-0351 VH-0352 VH-0370 VH-0376 VH-0388 PR-0266 " +
  "PR-0267 WP-0760 WP-0761 WP-0769 WP-0770 VH-0521");

const plain = value => String(value ?? "").trim().toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");

// Tables construites une seule fois. Un nom composé est lu dans son ordre naturel
// pour distinguer, par exemple, « œuf de dragon » de « dragon de feu ».
function lexicon(...entries) {
  const words = new Map();
  for (const [motif, labels] of entries) {
    for (const word of labels.split(" ")) words.set(word, motif);
  }
  return name => {
    for (const word of name.match(/[a-z]+/g) || []) {
      const match = words.get(word) ?? (word.endsWith("s") ? words.get(word.slice(0, -1)) : undefined);
      if (match) return match;
    }
  };
}
const lookup = (table, key) => Object.hasOwn(table, key) ? table[key] : undefined;

const weaponName = lexicon(
  [arms.greatsword, "espadon claymore zweihander"],
  [arms.katana, "katana sabre tanto wakizashi nodachi iaijutsu"],
  [arms.rapier, "rapiere fleuret estoc"],
  [arms.dagger, "dague couteau kriss poignard griffe scalpel cutter perforant"],
  [arms.axe, "hache hachette tomahawk tranchoir"],
  [arms.hammer, "marteau maillet merlin"],
  [arms.mace, "masse massue gourdin fleau matraque baton contondant nunchaku"],
  [arms.spear, "lance pique trident javelot javeline harpon epieu"],
  [arms.glaive, "glaive hallebarde naginata vouge"],
  [arms.scythe, "faux faucille kusarigama serpe"],
  [arms.crossbow, "arbalete carreau virets baliste"],
  [arms.bow, "arc fleche trait archer"],
  [arms.star, "etoile shuriken chakram boomerang lancer fronde sarbacane"],
  [arms.wand, "baguette talisman"], [arms.staff, "sceptre crosse focus"],
  [arms.tome, "grimoire livre tome codex"], [relic.orb, "orbe sphere boule"],
  [arms.lyre, "lyre luth harpe flute violon cor orgue tambour guitare"],
  [arms.whip, "fouet chaine lasso"], [arms.pistol, "pistolet revolver derringer"],
  [arms.rifle, "fusil mitrailleuse mitraillette carabine mousquet arquebuse"],
  [arms.sniper, "sniper precision"], [arms.cannon, "rayon plasma canon laser railgun"],
  [arms.sword, "epee lame cimeterre machette tranchant"],
  [gear.gauntlet, "gantelet poing"], [gear.shield, "bouclier"],
  [relic.cards, "carte eventail"], [relic.trophy, "coupe"], [relic.idol, "idole encensoir cloche"],
  [magic.rune, "sceau"], [tech.grenade, "grenade"], [tech.pick, "pioche"], [tech.shovel, "pelle"]
);

function ammunition(sub, name) {
  if (/cellule/.test(sub)) return tech.battery;
  if (/fleche/.test(sub) || /^(fleche|trait|volee)/.test(name)) return parts.arrows;
  if (/carreau/.test(sub) || /^(carreau|viret)/.test(name)) return arms.crossbow;
  if (/^(javeline|javelot)/.test(name)) return arms.spear;
  if (/grenade|obus/.test(sub) || /^(grenade|missile|torpille|bombe)/.test(name)) return tech.grenade;
  if (/^(cristal|eclat|pierre)/.test(name)) return relic.crystal;
  if (/^(cartouches?|balles?)\b/.test(name)) return parts.cartridge;
  return tech.ammo;
}

function weapon(cat, sub, name) {
  switch (cat) {
    case "munitions speciales": return ammunition(sub, name);
    case "implants": return sub === "neural" ? tech.chip : gear.arm;
    case "artefacts": if (name.startsWith("fragment")) return relic.stars; break;
    case "siege": return name.startsWith("baliste") ? arms.crossbow : travel.turret;
    case "instruments": return arms.lyre;
    case "doubles": return sub === "haches" ? arms.axe : sub === "pistolets" ? arms.pistol : arms.twins;
    case "dissimulees": return apparel(name) || weaponName(name) || arms.dagger;
    case "improvisees": return weaponName(name) || hardware(name) || arms.mace;
    case "vivantes": return weaponName(name) || apparel(name) || animal(name) || arms.sword;
    case "energetiques":
      if (sub === "lame") return arms.laser;
      if (/^(lance-|projecteur|emetteur)/.test(name)) return arms.cannon;
      return weaponName(name) || arms.cannon;
    case "a feu":
      if (sub === "fusil de precision" || /precision|sniper/.test(name)) return arms.sniper;
      if (sub === "lourd") return arms.cannon;
      return weaponName(sub) || weaponName(name) || arms.rifle;
    case "focus": case "magiques": case "rituelles": case "evolutives":
      if (sub === "baton" || name.startsWith("baton")) return arms.staff;
      if (sub === "focus") return weaponName(name) || arms.staff;
      break;
    case "jet magique": if (sub === "lame") return /^dague|^couteau/.test(name) ? arms.dagger : arms.star; break;
    case "de fortune": return weaponName(name) || weaponName(sub) || arms.rifle;
  }
  if (/precision|sniper/.test(name)) return arms.sniper;
  if (/deux mains/.test(name) && /epee|lame/.test(name)) return arms.greatsword;
  // Le Catalogue classe certaines rapières et certains katanas sous « Épée ».
  if (cat === "blanches" || cat === "contondantes" || sub === "lancer") {
    return weaponName(name.split(" ", 1)[0]) || weaponName(sub) || arms.sword;
  }
  return weaponName(sub) || weaponName(name) || arms.sword;
}

const apparel = lexicon(
  [gear.hood, "masque capuche cagoule foulard voile visage"],
  [gear.helm, "casque heaume sallet armet"], [gear.cap, "bonnet casquette beret calot kepi"],
  [gear.hat, "chapeau couvre coiffe"], [relic.crown, "couronne diademe tiare"],
  [gear.chest, "plastron cuirasse cotte mailles lamellaire"], [gear.plate, "plates harnois armure"],
  [gear.robe, "robe tunique kimono toge"], [gear.cloak, "cape manteau poncho pelerine echarpe"],
  [gear.vest, "gilet kevlar"], [gear.suit, "combinaison exosquelette scaphandre"],
  [gear.uniform, "uniforme costume habit vareuse"], [gear.jacket, "veste blouson parka"],
  [gear.shirt, "chemise haut chemisier maillot"], [gear.trousers, "pantalon short jupe jean"],
  [gear.gauntlet, "gantelet"], [gear.gloves, "gant moufle mitaine"],
  [gear.greaves, "greve jambiere soleret"], [gear.boots, "botte soulier chaussure semelle sandale chaussette"],
  [gear.buckler, "rondache targe bocle"], [gear.shield, "bouclier pavois"],
  [gear.belt, "ceinture ceinturon"], [gear.earrings, "boucle oreille piercing"],
  [gear.arm, "bras prothese"], [gear.bracer, "brassard bracelet manchette"],
  [relic.amulet, "pendentif amulette collier medaillon broche talisman chapelet bijou"],
  [relic.ring, "anneau bague alliance chevaliere"], [relic.watch, "montre chronometre"],
  [tech.binoculars, "lunette monocle"]
);
const armorClass = {
  balistique: gear.vest, camouflage: gear.cloak, capes: gear.cloak, combinaisons: gear.suit,
  intermediaire: gear.chest, lourde: gear.plate, legere: gear.leather, naturelle: gear.chest,
  robes: gear.robe, uniformes: gear.uniform, "couvre-chefs": gear.cap
};
function armor(cat, sub, name) {
  const exact = lookup(armorClass, cat);
  if (exact) return exact;
  switch (cat) {
    case "accessoires":
      if (sub === "couvre-chef") return apparel(name) || gear.hat;
      return apparel(sub) || apparel(name) || relic.amulet;
    case "artefacts":
      if (name.startsWith("reliure")) return relic.book;
      return apparel(name) || hardware(name) || gear.chest;
    case "boucliers": return sub === "leger" || /rond|targe|bois|bocle/.test(name) ? gear.buckler : gear.shield;
    case "futuriste": return sub === "champ" ? magic.shield : gear.suit;
    case "casques": return apparel(name) || gear.helm;
    case "bottes": return sub === "lourd" || /jambiere|greve|soleret/.test(name) ? gear.greaves : gear.boots;
    case "gants": return sub === "brassard" ? gear.bracer : sub === "lourd" || /gantelet/.test(name) ? gear.gauntlet : gear.gloves;
    case "bardes": return /cuir|toile/.test(name) ? gear.leather : gear.chest;
    case "vetements": return apparel(name) || apparel(sub) || gear.shirt;
    case "sets":
      if (/mage|pyromancien/.test(sub)) return gear.robe;
      if (/assassin|rodeur|eclaireur|chasse/.test(sub)) return gear.cloak;
      return /marin|roi|recrue/.test(sub) ? gear.uniform : gear.plate;
    default: return apparel(sub) || apparel(name) || gear.chest;
  }
}

const animal = lexicon(
  [life.egg, "oeuf"], [life.wolf, "loup louve louveteau chien dogue labrador husky lupan cerbere ours"],
  [life.cat, "chat chaton panthere lion tigre felin lynx"], [life.fox, "renard renarde renardeau foxien fennec"],
  [life.eagle, "aigle oiseau corbeau faucon griffon phenix phoenix hibou chouette harpie hippogriffe rapace"],
  [life.horse, "cheval chevaux poney etalon jument monture destrier licorne pegase"],
  [life.dragon, "dragon dragonnet wyverne drake basilic serpent hydre salamandre lezard"],
  [life.tree, "sylvain dryade arbre treant"], [life.plant, "plante fleur champignon"],
  [life.slime, "slime gelee blob"], [life.robot, "androide golem robot automate"],
  [life.ghost, "esprit fantome spectre revenant imp"], [relic.skull, "squelette liche zombie vampire"],
  [magic.butterfly, "papillon insecte fee"], [magic.water, "kraken ondine"], [travel.drone, "drone"]
);
const elements = lexicon(
  [magic.fire, "feu flamme brasier magma lave incendie ardent brulure braise"],
  [magic.ice, "glace neige givre gel froid glacier blizzard"],
  [magic.lightning, "foudre eclair electrique tonnerre orage"], [magic.water, "eau vague maree pluie brume ocean mer ondine"],
  [magic.stone, "terre roche pierre sable metal seisme"], [magic.wind, "vent air tornade bourrasque cyclone tempete"],
  [magic.sun, "soleil lumiere aube solaire rayon"], [magic.void, "ombre nuit chaos neant vide eclipse tenebres gravite"],
  [magic.stars, "etoile astre constellation ether astral"], [magic.portal, "espace portail dimension teleportation faille"],
  [magic.time, "temps temporel sablier acceleration rembobinage arret horloge minuit"], [magic.eye, "psychique mental vision regard oeil"],
  [magic.halo, "sacre divin benediction purification"], [magic.heal, "soin guerison regeneration"],
  [magic.soul, "ame sang spectral esprit maudit malediction"], [magic.heart, "vie amour resurrection"],
  [magic.rune, "rune glyphe arcane enchantement"], [life.tree, "nature plante racine foret liane"],
  [relic.crystal, "cristal"], [goods.poison, "poison venin toxine"], [arms.lyre, "son musique"]
);
function companion(cat, sub, name) {
  if (cat === "oeufs" || sub === "oeuf") return life.egg;
  switch (cat) {
    case "animal":
      if (sub === "oiseau") return life.eagle;
      if (sub === "aquatique") return magic.water;
      if (sub === "insecte") return magic.butterfly;
      return animal(name) || (sub === "domestique" ? life.cat : life.wolf);
    case "automate": return sub === "drone" ? travel.drone : life.robot;
    case "avatar": return magic.stars;
    case "esprit": return life.ghost;
    case "mercenaire": return life.knight;
    case "mort-vivant": return sub === "spectre" ? life.ghost : relic.skull;
    case "symbiote": return sub === "armure" ? gear.chest : sub === "esprit" ? life.ghost : life.slime;
    case "vegetal": return sub === "plante" ? life.plant : life.tree;
    case "elementaire": return elements(name) || magic.soul;
    default: return animal(name) || elements(name) || (sub === "majeure" ? life.dragon : life.slime);
  }
}

const vehicles = lexicon(
  [travel.car, "voiture automobile berline limousine suv citadine sportive"],
  [travel.truck, "camion fourgon utilitaire camionnette blinde blindee"],
  [travel.tank, "tank char chenilles"], [travel.bike, "moto scooter cycle velo hoverboard"],
  [travel.steam, "locomotive vapeur"], [travel.train, "train metro tramway tram wagon"],
  [travel.wagon, "charrette chariot attelage caravane roulotte"], [travel.coach, "carrosse fiacre caleche diligence"],
  [travel.ship, "voile voilier navire galion bateau fregate"], [travel.warship, "cuirasse destroyer canonniere"],
  [travel.boat, "barque canot vedette hors jet kayak"], [travel.submarine, "submersible bathyscaphe"],
  [travel.plane, "avion aeronef planeur"], [travel.helicopter, "helicoptere autogire helico"],
  [travel.balloon, "aerostat dirigeable ballon montgolfiere"], [travel.jetpack, "jetpack reacteurs"],
  [travel.cruiser, "vaisseau navette cargo yacht"], [travel.fighter, "chasseur intercepteur"],
  [travel.battleship, "croiseur corvette guerre"], [travel.station, "station orbitale"],
  [travel.mecha, "meca mecha marcheur"], [travel.drone, "drone"], [travel.portal, "portail porte"],
  [travel.engine, "moteur reacteur turbo propulseur"], [travel.turret, "tourelle canon artillerie"]
);
const vehicleParts = {
  armement: travel.turret, confort: life.chair, defense: magic.shield, navigation: tech.compass,
  propulsion: travel.engine, survie: tech.core, utilitaire: tech.tools
};
const partName = lexicon(
  [magic.shield, "bouclier coque blindage pavois"], [magic.portal, "dimensionnelle gravite distorsion"],
  [travel.engine, "moteur reacteur turbo propulseur"], [travel.ship, "rame mat voile foc gouvernail"],
  [travel.wagon, "essieu brancard harnais palonnier patin"], [life.bed, "couchette suite cabine"],
  [tech.headset, "autoradio"], [life.plant, "jardin"], [goods.aid, "medical trousse secours"],
  [goods.water, "eau"], [goods.crate, "soute tonneau coffre cale"], [goods.meal, "cuisine"],
  [tech.gear, "treuil roue"], [travel.turret, "canon tourelle buse"]
);
function vehicle(cat, sub, name) {
  switch (cat) {
    case "aerien": return vehicles(name) || vehicles(sub) || travel.plane;
    case "blindes": return sub === "leger" ? travel.truck : sub === "artillerie" ? travel.turret : travel.tank;
    case "carburants": return sub === "piece" ? travel.engine : tech.fuel;
    case "chantier": return /pelle|excavat/.test(name) ? tech.shovel : travel.truck;
    case "course":
      if (sub === "aerien") return travel.plane;
      if (sub === "nautique") return travel.boat;
      return sub === "spatial" ? travel.fighter : travel.car;
    case "ferroviaire": return sub === "locomotive" || /vapeur/.test(name) ? travel.steam : travel.train;
    case "forteresses mobiles":
      if (/orbital|spatial/.test(name)) return travel.station;
      return sub === "nautique" ? travel.warship : sub === "aerien" ? travel.balloon : travel.tank;
    case "habitats":
      if (sub === "spatial") return travel.station;
      if (sub === "flottant") return travel.ship;
      return vehicles(name) || (sub === "volant" ? travel.balloon : travel.wagon);
    case "modules": return partName(name) || hardware(name) || lookup(vehicleParts, sub) || tech.clockwork;
    case "montures": return animal(name) || life.horse;
    case "montures volantes":
      if (sub === "mecanique") return vehicles(name) || travel.jetpack;
      return animal(name) || elements(name) || life.eagle;
    case "motos": return travel.bike;
    case "mecanique": return sub === "drone" ? travel.drone : sub === "automate" ? life.robot : travel.mecha;
    case "nautique":
      if (sub === "sous-marin") return travel.submarine;
      if (/^(cuirasse|destroyer|fregate|croiseur|canon|navire de guerre)/.test(name)) return travel.warship;
      return /moteur|rame/.test(sub) ? travel.boat : travel.ship;
    case "portails": return travel.portal;
    case "sous-marins": return travel.submarine;
    case "vaisseaux":
      if (/^(croiseur|cuirasse|corvette|destroyer)/.test(name)) return travel.battleship;
      return vehicles(sub) || travel.cruiser;
    case "terrestre":
      if (sub === "monture") return animal(name) || life.horse;
      return vehicles(name) || vehicles(sub) || travel.car;
    default: return vehicles(name) || animal(name) || travel.car;
  }
}
const propertyClass = {
  agricole: life.mill, commerce: life.shop, culturel: life.temple, dimension: life.island,
  defensive: life.castle, guilde: life.castle, industrie: life.tower, laboratoire: tech.flask,
  minier: tech.pick, monde: life.planet, religieux: life.temple, station: life.satellite
};
function property(cat, sub, name) {
  const exact = lookup(propertyClass, cat);
  if (exact) return exact;
  if (sub === "minier") return tech.pick;
  if (/^(lit |chambre |cabine )/.test(name)) return life.bed;
  if (/^ferme/.test(name)) return life.mill;
  if (/^(lac|riviere)/.test(name)) return magic.water;
  if (/^(glacier|montagne|colline)/.test(name)) return name.startsWith("glacier") ? magic.ice : magic.stone;
  if (/\bile\b|flottant|oasis|dans un nuage/.test(name) || sub === "ile" || sub === "cotier") return life.island;
  if (/chateau|palais|forteresse|manoir|seigneurie/.test(name) || sub === "seigneurie") return life.castle;
  if (/appartement|studio|immeuble|tour|loft|penthouse|metropole/.test(name) || /ville|urbain/.test(sub)) return life.tower;
  if (/vaisseau/.test(name)) return travel.cruiser;
  if (sub === "naturel") return life.tree;
  return sub === "agricole" ? life.mill : life.cottage;
}

const hardware = lexicon(
  [tech.forge, "forge marteau pince scie enclume tournevis burin"], [tech.gear, "engrenage roue ressort poulie roulement pignon"],
  [tech.tools, "kit trousse outil mallette boite outillage"], [tech.drill, "perceuse foreuse visseuse"],
  [tech.shovel, "pelle beche"], [tech.pick, "pioche pic piolet"], [tech.trap, "piege collet mine"],
  [tech.battery, "batterie chargeur cellule accumulateur pile condensateur"], [tech.chip, "circuit puce processeur memoire ia"],
  [tech.headset, "radio casque ecouteur talkie interphone oreillette"], [tech.phone, "telephone smartphone communicateur"],
  [tech.binoculars, "lunette jumelle telescope"], [tech.camera, "camera camescope photo photographie"],
  [tech.scanner, "capteur scanner sonde detecteur radar sonar analyseur compteur testeur multimetre"],
  [tech.compass, "boussole compas gps sextant"], [tech.map, "plan carte schema"],
  [tech.cables, "cable fil faisceau rallonge bobine"], [tech.core, "noyau coeur generateur"],
  [tech.clockwork, "mecanisme automate horloge mecanique servomoteur"], [tech.flask, "alambic fiole eprouvette"],
  [tech.fuel, "huile carburant essence jerrican bidon"], [tech.scope, "viseur visee optique"],
  [goods.rope, "corde cordage grappin ficelle filet"], [goods.lantern, "torche lampe lanterne bougie cierge ampoule meche"],
  [goods.steel, "plaque barre tole ferraille"], [relic.tablet, "terminal tablette ecran ordinateur"],
  [life.robot, "robot golem omnitron androide"], [travel.drone, "drone"], [travel.engine, "moteur turbine reacteur"]
);
const keepsake = lexicon(
  [relic.key, "cle clef trousseau cadenas"], [relic.chest, "coffre coffret malle armoire placard"],
  [relic.coins, "piece monnaie jeton"], [relic.credits, "credit devise"],
  [relic.crystal, "cristal gemme diamant rubis saphir emeraude"], [relic.stars, "eclat fragment poussiere"],
  [relic.ticket, "ticket billet pass bon permis abonnement coupon laissez"],
  [relic.book, "grimoire manuel livre carnet album tome recueil traite codex"],
  [relic.pen, "encre encrier stylo crayon plume pinceau"], [relic.letter, "lettre contrat enveloppe sceau cachet courrier"],
  [relic.scroll, "parchemin rouleau velin feuillet recette diplome certificat"],
  [relic.dice, "osselet loto roulette echiquier"], [relic.cards, "carte tarot"],
  [relic.mask, "masque deguisement maquillage"], [relic.gift, "cadeau present peluche jouet"],
  [relic.medal, "medaille insigne badge decoration"], [relic.trophy, "trophee coupe"],
  [relic.idol, "idole statue statuette figurine autel relique"], [relic.orb, "orbe sphere boule perle miroir"],
  [life.roses, "fleur bouquet rose"], [life.plant, "plante pot jardiniere"],
  [life.bed, "lit oreiller couchette matelas hamac couchage drap couverture"],
  [life.chair, "tabouret fauteuil chaise table bureau canape trone"], [goods.fabric, "tapis rideau linge serviette chiffon"]
);
const matter = lexicon(
  [goods.wood, "bois buche planche rondin madrier poutre latte ecorce"],
  [goods.steel, "lingot lingotin barre fer acier bronze alliage tole plaque"],
  [goods.ore, "minerai bloc gravier marbre caillou pierre roche galet sable pepite argile dalle granit brique parpaing"],
  [goods.leather, "peau cuir fourrure daim carapace ecaille chitine"],
  [goods.fabric, "tissu soie textile velours fibre coton toile laine lin fil"],
  [goods.rope, "corde cordage ficelle"], [goods.seed, "graine pousse plant bulbe"],
  [goods.herb, "herbe feuille racine tige champignon seve mousse pistil petale"],
  [relic.skull, "os crane corne phalange vertebre squelette machoire dent"],
  [life.egg, "oeuf"], [goods.poison, "venin toxine poison"], [magic.eye, "oeil yeux"],
  [magic.feather, "plume aile"], [magic.heart, "coeur"], [magic.soul, "essence ame"],
  [tech.sample, "griffe glande sang echantillon fossile croc organe bec"],
  [tech.core, "noyau"], [relic.orb, "perle orbe boule"], [relic.stars, "eclat fragment poussiere"],
  [relic.crystal, "cristal gemme verre quartz"], [magic.rune, "rune glyphe"]
);
const supplies = lexicon(
  [goods.backpack, "sac besace sacoche havresac carquois bandouliere"],
  [goods.purse, "bourse porte pochette sachet"], [goods.crate, "caisse caisson boite etui conteneur cageot panier"],
  [goods.water, "bouteille gourde flasque outre eau"], [goods.mana, "fiole flacon elixir mana"],
  [goods.health, "potion baume sirop remede antidote"], [goods.aid, "pansement bandage pharmacie secours"],
  [goods.syringe, "seringue injection injecteur serum"], [goods.rope, "corde cordage"],
  [goods.liquor, "alcool whisky vin biere liqueur hydromel rhum cidre cocktail"],
  [goods.meal, "repas ration banquet croquette nourriture conserve"], [goods.bread, "pain brioche biscuit"],
  [goods.mug, "cafe the tisane mug tasse"], [goods.meat, "viande steak jambon"], [goods.fruit, "fruit pomme"],
  [tech.grenade, "explosif grenade bombe petard fumigene"], [goods.poison, "poison toxine venin"]
);
const food = {
  boulangerie: goods.bread, cafe: goods.mug, the: goods.mug, eau: goods.water, "fruits & legumes": goods.fruit,
  poisson: goods.meat, viande: goods.meat, spiritueux: goods.liquor, vin: goods.liquor, epicerie: goods.grain
};
const materials = {
  bois: goods.wood, lingot: goods.steel, minerai: goods.ore, pierre: goods.ore, cuir: goods.leather,
  "cuir & peau": goods.leather, tissu: goods.fabric, "tissu & fibre": goods.fabric, "os & corne": relic.skull,
  "resine & huile": tech.fuel, "verre & ceramique": relic.crystal, gemme: relic.crystal
};
const electronics = {
  communication: tech.headset, capteur: tech.scanner, energie: tech.battery,
  "ia domestique": tech.chip, implant: gear.arm, robot: life.robot, terminal: relic.tablet
};
const services = {
  formation: relic.book, hebergement: life.bed, information: relic.tablet, personne: life.knight,
  reparation: tech.tools, soin: goods.aid, transport: relic.ticket
};
const lootBySource = { plante: goods.herb, "mort-vivant": relic.skull, ombre: magic.soul, elementaire: tech.core };

function consumable(sub, name) {
  switch (sub) {
    case "bombe elementaire": case "explosif": return tech.grenade;
    case "parchemin": return relic.scroll;
    case "antidote": return /serum|injection/.test(name) ? goods.syringe : goods.health;
    case "potion": case "elixir":
      if (/mana|magie|magique|esprit|energie|mental|invisib|intelligence|ether/.test(name)) return goods.mana;
      return goods.health;
    default: return supplies(name) || hardware(name) || keepsake(name) || matter(name) ||
      (sub === "survie" ? goods.backpack : magic.rune);
  }
}
// La première partie du nom identifie l’objet. Une potion de sang reste une potion.
const subject = lexicon(
  [parts.fang, "croc dent defense canine incisive"], [parts.bone, "os phalange vertebre femur tibia"],
  [parts.talon, "griffe serre ongle"], [parts.horn, "corne ramure"], [parts.scale, "ecaille carapace"],
  [parts.blood, "sang hemolymphe ichor"], [parts.organ, "coeur organe glande foie entrailles"],
  [parts.mushroom, "champignon bolet truffe morille"], [parts.resin, "resine ambre seve poix"],
  [parts.clay, "vase argile ceramique porcelaine poterie kaolin jarre"], [parts.glass, "verre vitre vitrail vitrage"],
  [parts.salt, "sel salpetre sucre"], [parts.charge, "dynamite explosif petard"], [parts.flare, "fusee"],
  [parts.filter, "filtre respirateur"], [parts.pills, "comprime pilule medicament analgesique gelule antibiotique"],
  [parts.gauze, "pansement bandage compresse sparadrap gaze bandelette"], [parts.ink, "encre encrier"],
  [parts.radio, "talkie radio interphone"], [parts.panel, "disjoncteur fusible transformateur"],
  [parts.bucket, "seau brosse balai eponge savon lessive"], [parts.wardrobe, "armoire commode placard penderie"], [parts.mirror, "miroir"],
  [kit.bolts, "boulon vis ecrou rivet clou"], [kit.dna, "adn genome gene specimen echantillon"],
  [kit.fossil, "fossile ammonite coquille"], [kit.eye, "oeil pupille iris yeux"], [kit.soul, "ame spectre esprit ectoplasme"],
  [kit.candle, "bougie cierge"], [kit.sundial, "cadran gnomon"], [kit.fishing, "hamecon leurre harpon"],
  [kit.pan, "poele marmite casserole poelon"], [kit.saw, "scie"], [kit.sewing, "aiguille bobine couture"],
  [kit.pipes, "conduit tuyau tube canalisation"], [kit.chain, "chaine menotte entrave"],
  [kit.tent, "tente abri bivouac"], [kit.capsule, "capsule cartouche cylindre"],
  [kit.dewdrop, "rosee larme goutte"], [kit.sandwich, "sandwich burger"], [kit.ham, "jambon saucisson gigot"],
  [kit.cake, "gateau tarte patisserie chocolat"], [kit.cheese, "fromage camembert tomme brie bleu"],
  [kit.noodles, "nouille ramen soupe bouillon"]
);
function detail(cat, name) {
  if (/^chocolat chaud/.test(name)) return goods.mug;
  if (/^cote de /.test(name)) return goods.meat;
  if (/^serre/.test(name) && cat === "construction") return life.plant;
  if (/^boussole/.test(name) && cat === "oracles") return kit.sundial;
  if (/^(tableau|boitier|coffret) electrique/.test(name)) return parts.panel;
  if (/^(canne|fil|kit) (a|de) peche/.test(name)) return kit.fishing;
  if (/^(kit|necessaire|fil) (a|de) couture/.test(name)) return kit.sewing;
  if (/^(flacon|fiole|poche) (de |d')?sang/.test(name)) return parts.blood;
  if (/^(miche|tranche|meule|part|bol|portion) de /.test(name)) name = name.split(" de ")[1];
  if (/^(potion|elixir|tonique|philtre|breuvage|flacon)/.test(name)) {
    if (/furtiv|invisib|brume|ombre|discretion/.test(name)) return kit.mist;
    if (/chance|bonne fortune|prosperite/.test(name)) return kit.luck;
    if (/force|vigueur|energie|endurance|explos|rage|puissance|rapidite|celerite/.test(name)) return kit.vigor;
    if (/amour|affection|charme|seduction|charisme|passion/.test(name)) return kit.love;
    if (/nature|antidote|agilite|poison/.test(name)) return kit.dewdrop;
  }
  if (/^coeur/.test(name) && !["butin", "specimens", "trophees", "composants"].includes(cat)) return;
  return subject(name.split(/[ '-]/, 1)[0]);
}
function item(cat, sub, name) {
  // Ne pas confondre les dés avec les prépositions « de » ou « des ».
  if (/^des?\b/.test(name)) return relic.dice;
  if (!["plans", "munitions", "programmes", "services", "apparence"].includes(cat)) {
    const specific = detail(cat, name);
    if (specific) return specific;
  }
  switch (cat) {
    case "ticket": case "abonnements": return relic.ticket;
    case "alimentation":
      if (sub === "boisson") return supplies(name) || goods.mug;
      return lookup(food, sub) || goods.meal;
    case "apparence":
      if (sub === "monture") return life.horse;
      if (sub === "compagnon") return apparel(name) || life.cat;
      if (sub === "interface") return relic.tablet;
      if (sub === "titre") return relic.medal;
      return elements(name) || (sub === "aura" ? magic.halo : relic.mask);
    case "artisanat": return sub === "kit" ? tech.tools : hardware(name) || matter(name) || tech.forge;
    case "bureau": return sub === "sceau" ? relic.letter : sub === "rangement" ? goods.crate : relic.pen;
    case "butin":
      if (sub === "machine") return hardware(name) || tech.clockwork;
      return matter(name) || lookup(lootBySource, sub) || tech.sample;
    case "cadeaux": return sub === "fleurs" ? life.roses : apparel(name) || relic.gift;
    case "cles": return relic.key;
    case "coffres": return relic.chest;
    case "compagnon":
      if (sub === "nourriture") return goods.meal;
      if (sub === "soin") return supplies(name) || goods.aid;
      return apparel(name) || animal(name) || hardware(name) || life.horse;
    case "composants":
      if (sub === "rune") return magic.rune;
      if (sub === "piece") return hardware(name) || tech.gear;
      if (sub === "essence") return elements(name) || magic.soul;
      return matter(name) || tech.sample;
    case "consommables": return consumable(sub, name);
    case "constellation": return sub === "jeton" ? relic.coins : keepsake(name) || magic.stars;
    case "construction": return matter(name) || hardware(name) || (sub === "prefabrique" ? life.cottage : goods.crate);
    case "contenants":
      if (/^coffre|^malle\b/.test(name)) return relic.chest;
      return supplies(name) || (sub === "sac" ? goods.backpack : sub === "fiole" ? goods.mana : goods.crate);
    case "contrats": return relic.letter;
    case "cosmetique": return sub === "tatouage" ? relic.pen : relic.mask;
    case "divertissement": case "jouets":
      if (sub === "musique") return arms.lyre;
      return keepsake(name) || hardware(name) || (cat === "jouets" ? relic.gift : relic.dice);
    case "documents": return sub === "transport" || sub === "passage" ? relic.ticket : relic.letter;
    case "drogues": return goods.syringe;
    case "fragments": return relic.stars;
    case "graines":
      if (sub === "elevage") return animal(name) || life.horse;
      return name.startsWith("jardiniere") ? life.plant : goods.seed;
    case "grimoires": return name.startsWith("parchemin") ? relic.scroll : relic.book;
    case "hygiene": return keepsake(name) || supplies(name) || goods.aid;
    case "jetons": case "loterie": return sub === "billet" || /^(billet|ticket|bon )/.test(name) ? relic.ticket : relic.coins;
    case "luxe": return sub === "parfum" ? goods.mana : apparel(name) || keepsake(name) || relic.ring;
    case "materiaux": case "valeurs":
      if (sub === "composant tech") return hardware(name) || tech.chip;
      if (sub === "devises") return /billet|credit/.test(name) ? relic.credits : relic.coins;
      if (/^corde|^cordage/.test(name)) return goods.rope;
      return lookup(materials, sub) || matter(name) || relic.crystal;
    case "maudits":
      if (sub === "livre") return arms.tome;
      if (sub === "arme") return weaponName(name) || arms.sword;
      return apparel(name) || keepsake(name) || hardware(name) || relic.skull;
    case "meubles":
      if (/^(piano|orgue)/.test(name)) return arms.lyre;
      if (/^(bibliotheque|rayonnage)/.test(name)) return relic.book;
      if (/^portail/.test(name)) return travel.portal;
      return keepsake(name) || hardware(name) || life.chair;
    case "munitions": return ammunition(sub, name);
    case "medical":
      if (sub === "prothese") return gear.arm;
      if (/^(serum|seringue|inject)/.test(name)) return goods.syringe;
      if (sub === "medicament") return goods.health;
      if (sub === "soin magique") return magic.heal;
      return name.startsWith("scanner") ? tech.scanner : goods.aid;
    case "oracles": return keepsake(name) || magic.eye;
    case "outils":
      if (/^(longue-vue|jumelles|lunette)/.test(name)) return tech.binoculars;
      if (/^(telephone|smartphone)/.test(name)) return tech.phone;
      return hardware(name) || weaponName(name) || tech.tools;
    case "pieges": return /cadenas|serrure/.test(name) ? relic.key : tech.trap;
    case "plans": return sub === "recette" ? relic.scroll : tech.map;
    case "poisons": return goods.poison;
    case "programmes": return tech.chip;
    case "quotidien": return supplies(name) || hardware(name) || keepsake(name) || apparel(name) || goods.backpack;
    case "reliques": return apparel(name) || keepsake(name) || weaponName(name) || relic.idol;
    case "rituel": return sub === "bougie" ? goods.lantern : sub === "autel" ? relic.idol : matter(name) || magic.rune;
    case "recuperation":
      if (sub === "carburant") return tech.fuel;
      if (sub === "ferraille") return goods.steel;
      if (sub === "trouvaille") return keepsake(name) || hardware(name) || goods.crate;
      return hardware(name) || (sub === "electronique" ? tech.chip : tech.clockwork);
    case "savoir": return sub === "carte" ? tech.map : sub === "donnees" ? relic.tablet : relic.book;
    case "science": return sub === "echantillon" ? tech.sample : hardware(name) || tech.flask;
    case "scenario": return sub === "cle" ? relic.key : sub === "recompense" ? relic.chest : relic.letter;
    case "services": return lookup(services, sub) || relic.ticket;
    case "specimens": return sub === "vivant" ? animal(name) || tech.sample : tech.sample;
    case "trophees": return sub === "distinction" ? relic.medal : matter(name) || tech.sample;
    case "tresors":
      if (name.startsWith("plume")) return magic.feather;
      if (/^(etoile|larme)/.test(name)) return elements(name) || relic.crystal;
      return apparel(name) || keepsake(name) || matter(name) || weaponName(name) || hardware(name) || relic.chest;
    case "electronique":
      if (sub === "energie") return /reacteur|generateur/.test(name) ? tech.core : tech.battery;
      return hardware(name) || lookup(electronics, sub) || tech.chip;
    case "evolution": return relic.crystal;
    default: return supplies(name) || keepsake(name) || apparel(name) || matter(name) ||
      hardware(name) || weaponName(name) || animal(name) || vehicles(name) || elements(name) || relic.gift;
  }
}

const systemSkill = {
  amis: magic.heart, analyse: magic.eye, appel: tech.phone, boutique: life.shop, calendrier: relic.watch,
  carte: tech.map, classement: relic.trophy, codex: relic.book, groupe: magic.banner, guilde: life.castle,
  inventaire: goods.backpack, journal: relic.pen, messages: relic.letter, quetes: relic.scroll,
  raid: magic.swords, sauvegarde: magic.time, securite: relic.key, echange: relic.coins
};
const talents = {
  acceleration: magic.time, assassinat: magic.dagger, banniere: magic.banner, bouclier: magic.shield,
  chasse: arms.bow, contre: magic.swords, cri: magic.banner, defense: magic.shield, frappe: magic.fist,
  garde: magic.shield, mouvement: magic.wind, tactique: magic.banner, provocation: magic.banner,
  charme: magic.heart, dressage: life.wolf, terreur: relic.skull, construct: life.robot, contrat: relic.letter,
  "arme invoquee": magic.swords, familier: life.cat, "mort-vivant": relic.skull, arme: magic.swords,
  armure: magic.shield, corps: magic.fist, "deux mains": arms.greatsword, "double arme": arms.twins,
  samourai: arms.katana, moine: magic.fist, assassin: magic.dagger, druide: life.tree, energie: arms.laser,
  invocateur: life.ghost, kannagi: magic.halo, artisan: tech.forge, combatif: magic.swords, magique: magic.rune,
  ombre: magic.dagger, production: life.mill, savoir: magic.book, service: life.shop, technique: tech.tools,
  chance: relic.dice, esprit: magic.eye, resistance: magic.shield, sens: magic.eye, economie: relic.coins,
  aura: magic.halo, aerien: travel.plane, monture: life.horse, mecanique: travel.mecha, nautique: travel.ship,
  spatial: travel.cruiser, terrestre: travel.car, astrite: magic.stars, foxien: life.fox, lupan: life.wolf,
  omnitron: life.robot, vampire: relic.skull, eveille: magic.rune, humain: life.knight, intimidation: relic.skull,
  marchandage: goods.purse, mensonge: relic.mask, reputation: relic.medal, seduction: magic.heart,
  resurrection: magic.heart, purification: magic.halo, soin: magic.heal, buff: magic.halo, renfort: magic.fist,
  abri: life.cottage, climat: magic.wind, orientation: tech.compass, pistage: magic.eye, cybernetique: gear.arm,
  drones: travel.drone, ingenierie: tech.gear, art: relic.pen, artisanat: tech.forge, commerce: life.shop,
  cuisine: goods.meal, exploration: tech.compass, propriete: life.cottage, social: magic.heart,
  camouflage: magic.void, deguisement: relic.mask, larcin: goods.purse, piege: tech.trap
};
const occupation = lexicon(
  [tech.forge, "forge forgeron metallurgie"], [tech.flask, "alchimiste alchimie chimiste"],
  [goods.meal, "cuisine cuisinier patissier"], [magic.heal, "medecin chirurgien infirmier"],
  [life.mill, "fermier cultivateur"], [tech.pick, "mineur carrier"], [arms.axe, "bucheron"],
  [relic.pen, "auteur ecrivain dessinateur"], [tech.map, "cartographe"], [tech.chip, "hacker"],
  [life.shop, "marchand vendeur"], [magic.dagger, "voleur assassin"], [tech.compass, "navigateur explorateur"]
);
function skill(cat, sub, name) {
  const subject = lookup(talents, sub);
  switch (cat) {
    case "arts":
      if (sub === "cuisine") return goods.meal;
      if (sub === "peinture") return relic.pen;
      return /musique|barde/.test(sub) ? arms.lyre : relic.mask;
    case "combat": return subject || weaponName(name) || magic.swords;
    case "commandement": return magic.banner;
    case "constellation": return magic.stars;
    case "corps": return elements(name) || (sub === "endurance" ? magic.shield : magic.fist);
    case "divination": return magic.eye;
    case "domination": return subject || magic.eye;
    case "espace-temps": return elements(sub) || magic.time;
    case "eveil":
      if (/poing|bras/.test(name)) return magic.fist;
      if (/couronne/.test(name)) return relic.crown;
      return elements(name) || weaponName(name) || magic.book;
    case "fabrication": return sub === "forge magique" ? tech.forge : sub === "vivant" ? life.tree : life.robot;
    case "fleau": case "malediction": return sub === "contre-malediction" ? magic.halo : relic.skull;
    case "furtivite": return subject || magic.dagger;
    case "impregnation": return elements(name) || subject || magic.rune;
    case "invocation": return animal(name) || elements(name) || subject || elements(sub) || magic.rune;
    case "langues": return magic.book;
    case "magie":
      if (/^(soin|guerison|purification|resurrection)/.test(name)) return elements(name) || magic.heal;
      return elements(sub) || elements(name) || magic.rune;
    case "maitrise":
      if (sub === "magique" && /baton/.test(name)) return arms.staff;
      if (/deux mains/.test(name)) return arms.greatsword;
      return weaponName(name) || subject || (sub === "feu" ? arms.cannon : magic.swords);
    case "monde": return life.planet;
    case "metamorphose": return animal(name) || elements(name) || magic.butterfly;
    case "metier": case "utilitaire": return occupation(name) || subject || tech.tools;
    case "passif": return subject || elements(sub) || magic.halo;
    case "pilotage": return subject || vehicles(name) || tech.compass;
    case "raciale": return subject || magic.stars;
    case "scenario": return sub === "groupe" ? magic.banner : magic.book;
    case "sociale": return subject || magic.heart;
    case "soutien": return subject || magic.shield;
    case "survie": return /piege/.test(name) ? tech.trap : subject || tech.compass;
    case "systeme": return lookup(systemSkill, sub) || relic.tablet;
    case "technologie": return sub === "energie" ? tech.core : subject || tech.chip;
    default: return elements(name) || elements(sub) || weaponName(name) || animal(name) || magic.book;
  }
}
const titles = {
  boutique: goods.purse, cache: relic.mask, constellation: magic.stars, explorateur: tech.compass,
  faction: magic.banner, honorifique: relic.medal, negatif: relic.skull, saisonnier: relic.gift,
  scenario: relic.scroll, social: relic.medal, succes: relic.trophy, tueur: magic.swords, evenement: relic.trophy
};
function title(cat, name) {
  if (/^(roi|reine|prince|empereur|seigneur)\b/.test(name)) return relic.crown;
  if (cat === "tueur") return animal(name) || magic.swords;
  return lookup(titles, cat) || relic.medal;
}

/** Résolution locale à la demande. Aucune lecture du Catalogue ou de fichier image. */
export function motifOf(entry) {
  const dedicated = lookup(legend, entry?.id);
  if (dedicated) return dedicated;
  const cat = plain(entry?.cat ?? entry?.category);
  const sub = plain(entry?.sub ?? entry?.subtype);
  const name = plain(entry?.n ?? entry?.name);
  switch (entry?.t ?? entry?.type) {
    case "weapon": return weapon(cat, sub, name);
    case "armor": return armor(cat, sub, name);
    case "vehicle": return vehicle(cat, sub, name);
    case "companion": return companion(cat, sub, name);
    case "property": return property(cat, sub, name);
    case "skill": return skill(cat, sub, name);
    case "title": return title(cat, name);
    case "cosm": return /(?:^|:)phone:/.test(entry.gid || entry.id) ? tech.phone : relic.cards;
    default: return item(cat, sub, name);
  }
}
