function choices(dealId, group, slug, items) {
  return items.map(([id, name, priceDelta]) => ({
    id: `${dealId}-${slug}-${id}`,
    group,
    name,
    priceDelta,
    available: true,
  }));
}

const drinks = [
  ["33cl", "Boisson 33 cl", 0],
  ["zero", "Coca-Cola Zéro", 0],
  ["7up", "7UP", 0],
  ["oasis", "Oasis Tropical", 0],
  ["perrier", "Perrier", 0],
];

export const DEALS = [
  {
    code: "deal-solo",
    slug: "formule-decouverte",
    name: "Formule Découverte",
    price: 16.9,
    image: "/menu/decouverte.jpg",
    description: "Pour 1 personne : Butter Chicken, riz basmati, 1 samosa et 1 boisson 33 cl.",
    variants: choices("deal-solo", "Boisson", "boisson", drinks),
  },
  {
    code: "deal-duo",
    slug: "formule-gourmande",
    name: "Formule Gourmande",
    price: 19.99,
    image: "/menu/gourmande.jpg",
    description: "Pour 1 personne : Chicken Tikka Masala ou Chicken Masala, riz basmati, 4 pakoras et 1 boisson 33 cl.",
    variants: [
      ...choices("deal-duo", "Plat", "plat", [
        ["tikka", "Chicken Tikka Masala", 0],
        ["masala", "Chicken Masala", 0],
      ]),
      ...choices("deal-duo", "Boisson", "boisson", drinks),
    ],
  },
  {
    code: "deal-veg",
    slug: "formule-vegetarienne",
    name: "Formule Végétarienne",
    price: 16.9,
    image: "/menu/mix-vegetables.jpg",
    description: "Pour 1 personne : plat végétarien au choix, riz basmati, Aloo Tikki et 1 boisson 33 cl.",
    variants: [
      ...choices("deal-veg", "Plat", "plat", [
        ["dal", "Masala Dal", 0],
        ["mix", "Mix Végétales", 0],
        ["palak", "Palak Paneer", 0],
      ]),
      ...choices("deal-veg", "Boisson", "boisson", drinks),
    ],
  },
];
