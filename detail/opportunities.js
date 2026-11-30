// Opportunity data (fake data for now, same roles as the Filter page).
// Later this will come from the database. Used by the Detail page and the Map page.
// Open a role with:  ../detail/detail.html?id=gardening

const OPPORTUNITIES = [
    {
        id: "gardening",
        title: "Gardening",
        organisation: "Green Spaces Newcastle",
        category: "Community Service",
        image: "../filter/images/gardening.jpg",
        description: "Help maintain community gardens by planting flowers, watering plants and keeping green spaces clean and welcoming.",
        expectations: "Wear outdoor clothes and closed shoes. Gloves and tools are provided. No experience needed.",
        type: "Group",
        paid: false,
        location: "Exhibition Park, Newcastle/NE",
        lat: 54.9862, lng: -1.6199,          // public (approximate) location only
        deadline: "25 January 2027",
        places: 3,
        slots: ["Sat 9 Jan 2027, 10:00 - 13:00", "Sat 16 Jan 2027, 10:00 - 13:00"]
    },
    {
        id: "soup-kitchen",
        title: "Soup Kitchen",
        organisation: "People's Kitchen",
        category: "Community Service",
        image: "../filter/images/soup-kitchen.jpg",
        description: "Support people in need by preparing meals, serving food and helping create a friendly, welcoming environment.",
        expectations: "Be friendly and on time. A food hygiene briefing is given on your first shift.",
        type: "Group",
        paid: false,
        location: "City centre, Newcastle/NE",
        lat: 54.9738, lng: -1.6132,
        deadline: "20 December 2026",
        places: 5,
        slots: ["Fri 11 Dec 2026, 17:00 - 20:00", "Fri 18 Dec 2026, 17:00 - 20:00"]
    },
    {
        id: "litter-picking",
        title: "Community Litter Picker",
        organisation: "Keep Tyne Tidy",
        category: "Community Service",
        image: "../filter/images/litter-picking.jpg",
        description: "Join local volunteers to collect litter, protect the environment and help keep parks and streets clean.",
        expectations: "Outdoor clothes. Litter pickers, bags and gloves are provided. Families are welcome.",
        type: "Group",
        paid: false,
        location: "Leazes Park, Newcastle/NE",
        lat: 54.9805, lng: -1.6225,
        deadline: "15 December 2026",
        places: 8,
        slots: ["Sun 13 Dec 2026, 10:00 - 12:00"]
    },
    {
        id: "transport",
        title: "Transport Scheme",
        organisation: "Tyneside Community Transport",
        category: "Health and Social Care",
        image: "../filter/images/transport.jpg",
        description: "Help elderly and vulnerable residents travel safely to medical appointments, shops and community activities.",
        expectations: "Full UK driving licence and a DBS check are needed. Experience with older people is helpful.",
        type: "Individual",
        paid: false,
        location: "Heaton, Newcastle/NE",
        lat: 54.9775, lng: -1.5850,
        deadline: "10 January 2027",
        places: 12,
        slots: ["Mon 4 Jan 2027, 09:00 - 12:00", "Wed 6 Jan 2027, 13:00 - 16:00"]
    }
];

function findOpportunity(id) {
    return OPPORTUNITIES.find(o => o.id === id) || null;
}
