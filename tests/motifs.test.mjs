import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { motifOf } from "../scripts/motifs.js";

const sheets = ["relics", "goods", "tech", "weapons", "armor", "powers", "living", "transport", "materials", "supplies"];
const legends = [
  "VH-0044", "IT-0104", "VH-0056", "VH-0057", "SK-9236", "SK-9349",
  "WP-0171", "VH-0111", "PR-0074", "AR-0555", "AR-0771", "IT-10555",
  "IT-10695", "IT-10771", "IT-10776", "IT-10779", "SK-10867", "VH-0186",
  "VH-0316", "VH-0328", "VH-0341", "VH-0343", "VH-0344", "VH-0346",
  "VH-0351", "VH-0352", "VH-0370", "VH-0376", "VH-0388", "PR-0266",
  "PR-0267", "WP-0760", "WP-0761", "WP-0769", "WP-0770", "VH-0521"
];

test("Les 286 illustrations locales sont des fichiers WebP distincts et complets", async () => {
  const contents = new Set();
  for (const sheet of [...sheets, "legend"]) {
    const count = sheet === "legend" ? 36 : 25;
    for (let index = 0; index < count; index++) {
      const file = sheet + "-" + index + ".webp";
      const image = await readFile(new URL("../assets/lots/" + file, import.meta.url));
      assert.equal(image.toString("ascii", 0, 4), "RIFF", file);
      assert.equal(image.toString("ascii", 8, 12), "WEBP", file);
      assert.equal(image.readUInt32LE(4) + 8, image.length, file);
      contents.add(image.toString("base64"));
    }
  }
  assert.equal(contents.size, 286);
});

test("Les 36 légendes restent attachées à leur identifiant après renommage, tri ou changement de rang", () => {
  for (const id of [...legends].reverse()) {
    assert.deepEqual(motifOf({ id, rang: "E", n: "Renommé" }), { sheet: "legend", index: legends.indexOf(id) });
  }
  assert.deepEqual(motifOf({ id: "VH-perso", rang: "SSS", t: "vehicle", cat: "Motos" }), { sheet: "transport", index: 3 });
});

function verify(type, cases) {
  for (const [cat, sub, n, sheet, index] of cases) {
    const entry = Object.freeze({ t: type, cat, sub, n });
    assert.deepEqual(motifOf(entry), { sheet, index }, [type, cat, sub, n].join(" · "));
  }
}

test("Armes et équipement — priorité au sujet, y compris les anciens sous-types", () => {
  verify("weapon", [
    ["Blanches", "Épée", "Katana", "weapons", 2],
    ["Blanches", "Épée", "Épée à deux mains", "weapons", 1],
    ["Contondantes", "Masse", "Marteau de guerre", "weapons", 7],
    ["Contondantes", "Bâton", "Bâton d'arrêt", "weapons", 8],
    ["Magiques", "Focus", "Bâton de mage", "weapons", 15],
    ["Magiques", "Focus", "Baguette", "weapons", 16],
    ["À feu", "Fusil", "Fusil de précision", "weapons", 22],
    ["Énergétiques", "Lame", "Lame plasma", "weapons", 24],
    ["Doubles", "Dagues", "Dagues jumelles", "weapons", 5],
    ["Jet magique", "Carte", "Carte de feu", "relics", 22],
    ["Dissimulées", "Bijou", "Bague-dard", "relics", 14]
  ]);
  verify("armor", [
    ["Accessoires", "Boucle d’oreille", "Pendants d'or", "armor", 22],
    ["Boucliers", "Léger", "Bouclier rond", "armor", 20],
    ["Casques", "Léger", "Capuche de cuir", "armor", 1],
    ["Vêtements", "Couvre-chefs", "Casquette", "armor", 3],
    ["Futuriste", "Exosquelette", "Modèle Nova", "armor", 9],
    ["Accessoires", "Anneau", "Alliance de glace", "relics", 14]
  ]);
});

test("Objets — différencier les consommables, les matériaux et les plans de fabrication", () => {
  verify("item", [
    ["Construction", "Élément", "Tableau électrique", "materials", 21],
    ["Alimentation", "Ration", "Bol de nouilles du quai 9", "supplies", 24],
    ["Butin", "Bête", "Croc de loup gris", "materials", 0],
    ["Consommables", "Survie", "Filtre à anomalies lourd", "materials", 16],
    ["Électronique", "Communication", "Talkie de ferraille", "materials", 20],
    ["Alimentation", "Boulangerie", "Baguette", "goods", 6],
    ["Consommables", "Potion", "Potion de soin mineure", "goods", 0],
    ["Consommables", "Potion", "Potion de mana", "goods", 1],
    ["Consommables", "Parchemin", "Parchemin de feu", "relics", 5],
    ["Poisons", "Alchimique", "Huile de lame", "goods", 2],
    ["Matériaux", "Tissu & Fibre", "Soie de rêve", "goods", 19],
    ["Matériaux", "Cuir & Peau", "Peau de loup", "goods", 18],
    ["Munitions", "Cellules", "Cellule plasma", "tech", 7],
    ["Munitions", "Carreaux", "Virets d’argent", "weapons", 13],
    ["Électronique", "Capteur", "Caméra de surveillance", "tech", 12],
    ["Plans", "Craft", "Plan : Épée d'acier", "tech", 15],
    ["Coffres", "Butin", "Coffre de la Couronne", "relics", 2],
    ["Quotidien", "Base", "Dé", "relics", 21],
    ["Meubles", "Appartement", "Lit de la Reine", "living", 15],
    ["Cadeaux", "Fleurs", "Bouquet de roses", "living", 12],
    ["Ticket", "", "Ticket Orbis Premium", "relics", 19]
  ]);
});

test("Sorts et titres — distinguer écoles élémentaires, maniement d'armes et fonctions du Système", () => {
  verify("skill", [
    ["Magie", "Foudre", "Arc", "powers", 2],
    ["Magie", "Feu", "Bouclier de flammes", "powers", 0],
    ["Magie", "Lumière", "Soin majeur", "powers", 13],
    ["Magie", "Temps", "Instant volé", "powers", 10],
    ["Espace-Temps", "Téléportation", "Pas de côté", "powers", 9],
    ["Maîtrise", "Feu", "Maîtrise des pistolets", "weapons", 20],
    ["Maîtrise", "Distance", "Maîtrise de l'arc", "weapons", 12],
    ["Métamorphose", "Animale", "Forme de loup", "living", 0],
    ["Système", "Messages", "Pièces jointes", "relics", 7],
    ["Système", "Inventaire", "Tri automatique", "goods", 21]
  ]);
  verify("title", [
    ["Explorateur", "", "Premier pas", "tech", 14],
    ["Tueur", "", "Tueur de dragons", "living", 5],
    ["Saisonnier", "", "Roi du festival", "relics", 13]
  ]);
});

test("Compagnons, lieux et transports — sujets proches mais illustrations distinctes", () => {
  verify("companion", [
    ["Œufs", "Légendaire", "Œuf de dragon", "living", 6],
    ["Créature", "Majeure", "Dragon des glaces", "living", 5],
    ["Créature", "Mineure", "Slime de glace", "living", 11],
    ["Animal", "Sauvage", "Renard", "living", 2],
    ["Automate", "Drone", "Drone espion", "transport", 24]
  ]);
  verify("property", [
    ["Terrain", "Île", "Île tropicale", "living", 24],
    ["Agricole", "Ferme", "Ferme de mana", "living", 21],
    ["Monde", "Lune", "Lune", "living", 22],
    ["Défensive", "Fort", "Citadelle de fer", "living", 17],
    ["Habitation", "Location", "Appartement à Sophora", "living", 19]
  ]);
  verify("vehicle", [
    ["Ferroviaire", "Locomotive", "Locomotive à mana", "transport", 4],
    ["Ferroviaire", "Train", "Train fantôme", "transport", 5],
    ["Montures", "Cheval", "Cheval de trait", "living", 4],
    ["Vaisseaux", "Chasseur", "Intercepteur", "transport", 17],
    ["Vaisseaux", "Station", "Station de ravitaillement", "transport", 19],
    ["Aérien", "Aéronef", "Hélicoptère lourd", "transport", 13]
  ]);
});

test("Ajouts du MJ, graphies alternatives et entrées incomplètes", () => {
  const entry = { type: "weapon", name: "  ÉPÉE DE GIVRE ".normalize("NFD") };
  assert.deepEqual(motifOf(entry), { sheet: "weapons", index: 0 });
  entry.name = "Arbalète de poing";
  assert.deepEqual(motifOf(entry), { sheet: "weapons", index: 13 });
  assert.deepEqual(motifOf({ n: "Œuf de dragon" }), { sheet: "living", index: 6 });
  assert.deepEqual(motifOf({ t: "cosm", gid: "phone:wall:rift" }), { sheet: "tech", index: 10 });
  assert.deepEqual(motifOf({ t: "cosm", gid: "card:frame:gold" }), { sheet: "relics", index: 22 });
  for (const entry of [undefined, null, {}, { id: "__proto__" }, { id: "constructor", cat: "toString" }]) {
    const art = motifOf(entry);
    assert.ok(Object.isFrozen(art));
    assert.deepEqual(art, { sheet: "relics", index: 20 });
  }
});

// Audit hors ligne facultatif, sans embarquer les données d'un autre module.
// TLH_CATALOGUE=/chemin/vers/data/catalogue.json node --test tests/motifs.test.mjs
if (process.env.TLH_CATALOGUE) {
  test("Catalogue 5.1.0 — vérifier chaque référence et les 286 emplacements", async () => {
    const { items } = JSON.parse(await readFile(process.env.TLH_CATALOGUE, "utf8"));
    assert.equal(items.length, 15071);
    assert.deepEqual(items.filter(x => x.rang === "SSS").map(x => x.id), legends);
    const used = new Set();
    for (const entry of items) {
      const { sheet, index } = motifOf(entry);
      const dedicated = entry.rang === "SSS";
      assert.ok(dedicated ? sheet === "legend" : sheets.includes(sheet), entry.id);
      assert.ok(Number.isInteger(index) && index >= 0 && index < (dedicated ? 36 : 25), entry.id);
      used.add(sheet + "/" + index);
    }
    assert.equal(used.size, 286);
  });
}
