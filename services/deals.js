function choices(dealId, group, slug, items) {
  return items.map(([id, name, priceDelta]) => ({
    id: `${dealId}-${slug}-${id}`,
    group,
    name,
    priceDelta,
    available: true,
  }));
}

const chicken = [
  ["butter", "Butter Chicken", 0],
  ["tikka", "Poulet Tikka Masala", 0],
  ["masala", "Chicken Masala", 0],
  ["korma", "Chicken Shahi Korma", 0],
  ["karahi", "Chicken Karahi", 0],
  ["madras", "Chicken Madras", 0],
  ["achari", "Chicken Achari", 0.6],
  ["bhuna", "Chicken Bhuna", 1.1],
];

const veg = [
  ["dal", "Masala Dal", 0],
  ["mix", "Mix Vegetables", 0],
  ["palak", "Palak Paneer", 0.5],
  ["biryani", "Biryani végétarien", 1],
];

const starters = [
  ["samosa", "Samosas végétariens", 0],
  ["pakora", "Pakoras végétariens", 1],
];

const drinks = [
  ["coca", "Coca-Cola", 0],
  ["sprite", "Sprite", 0],
  ["eau", "Eau", 0],
  ["lassi", "Lassi mangue", 1],
];

export const DEALS = [
  {
    code: "deal-solo",
    slug: "formule-solo",
    name: "Formule Solo",
    price: 19.9,
    image: "/menu/decouverte.jpg",
    description: "Pour 1 personne : choisissez un plat poulet, une entrée et une boisson 33 cl. Riz basmati inclus.",
    variants: [
      ...choices("deal-solo", "Plat", "plat", chicken),
      ...choices("deal-solo", "Entrée", "entree", starters),
      ...choices("deal-solo", "Boisson", "boisson", drinks),
    ],
  },
  {
    code: "deal-veg",
    slug: "formule-vegetarienne",
    name: "Formule Végétarienne",
    price: 16.9,
    image: "/menu/mix-vegetables.jpg",
    description: "Pour 1 personne : choisissez un plat végétarien, une entrée et une boisson 33 cl. Riz basmati inclus.",
    variants: [
      ...choices("deal-veg", "Plat", "plat", veg),
      ...choices("deal-veg", "Entrée", "entree", starters),
      ...choices("deal-veg", "Boisson", "boisson", drinks),
    ],
  },
  {
    code: "deal-duo",
    slug: "formule-duo",
    name: "Formule Duo",
    price: 34.9,
    image: "/menu/duo.jpg",
    description: "Pour 2 personnes : choisissez deux plats poulet, une entrée et deux boissons 33 cl. Riz basmati inclus.",
    variants: [
      ...choices("deal-duo", "Plat 1", "plat1", chicken),
      ...choices("deal-duo", "Plat 2", "plat2", chicken),
      ...choices("deal-duo", "Entrée", "entree", starters),
      ...choices("deal-duo", "Boisson 1", "boisson1", drinks),
      ...choices("deal-duo", "Boisson 2", "boisson2", drinks),
    ],
  },
];
