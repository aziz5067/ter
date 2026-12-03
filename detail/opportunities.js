// Opportunity data (fake data for now, same roles as the Filter page).
// Later this will come from the database. Used by the Detail page and the Map page.
// Open a role with:  ../detail/detail.html?id=gardening

const OPPORTUNITIES = [
    {
        id: "gardening",
        title: "Community Garden Day",
        organisation: "Green Spaces Newcastle",
        image: "../filter/images/gardening.jpg",
        description:
            "We're a friendly, volunteer-run garden turning a once-empty plot into a space for growing " +
            "vegetables, flowers and wildlife. Every Saturday, a mix of regulars and newcomers (from teenagers " +
            "to people in their 80s) work together on planting, weeding, watering and harvesting. Everything we " +
            "grow is shared between volunteers and the local food bank. You don't need to know anything about " +
            "gardening. We'll show you what to do, and you can work at your own pace.",
        lookFor: [
            "A bit of patience (plants take time!)",
            "Friendly and willing people",
            "Enjoying being outdoors",
            "Being happy to chat or work quietly, whichever you prefer"
        ],
        commitment: [
            "Attend gardening sessions once a week",
            "2-3 hours per week (flexible)",
            "Helping with planting and maintaining the community garden"
        ],
        skills: ["Gardening skills", "Teamwork", "Problem solving", "Time management"],
        volunteeringType: "Unpaid, regular Saturday volunteering. Come solo or bring up to 3 others, including children.",
        location: "Ouseburn, Newcastle/NE",
        address: "Ouseburn Farm, Ouseburn Rd, Newcastle upon Tyne NE1 2PA",
        lat: 54.9752, lng: -1.5960,
        email: "volunteering@example.org",
        telephone: "0191 498 0001",
        deadline: "25 January 2027",
        places: 3,
        slots: [
            { date: "2027-01-09", time: "10:00 - 13:00" },
            { date: "2027-01-16", time: "10:00 - 13:00" },
            { date: "2027-01-23", time: "10:00 - 13:00" }
        ]
    },
    {
        id: "soup-kitchen",
        title: "Soup Kitchen",
        organisation: "Tyne Community Kitchen",
        image: "../filter/images/soup-kitchen.jpg",
        description:
            "Support people in need by preparing meals, serving food and helping create a friendly, welcoming " +
            "environment. Every Friday evening we cook a hot meal for around 60 guests. New volunteers work " +
            "alongside an experienced team leader on their first shift.",
        lookFor: [
            "A friendly, non-judgemental attitude",
            "Being on time for your shift",
            "Happy to help in the kitchen or serve at the tables"
        ],
        commitment: [
            "One Friday evening shift",
            "3 hours per shift",
            "Preparing, serving and clearing up"
        ],
        skills: ["Food hygiene", "Teamwork", "Communication", "Customer service"],
        volunteeringType: "Unpaid, Friday evening volunteering. Group volunteering is welcome (over 16s).",
        location: "City centre, Newcastle/NE",
        address: "Westgate Road, Newcastle upon Tyne",
        lat: 54.9696, lng: -1.6195,
        email: "kitchen@example.org",
        telephone: "0191 498 0002",
        deadline: "20 December 2026",
        places: 5,
        slots: [
            { date: "2026-12-11", time: "17:00 - 20:00" },
            { date: "2026-12-18", time: "17:00 - 20:00" }
        ]
    },
    {
        id: "litter-picking",
        title: "Community Litter Picker",
        organisation: "Keep Tyne Tidy",
        image: "../filter/images/litter-picking.jpg",
        description:
            "Join local volunteers to collect litter, protect the environment and help keep parks and streets " +
            "clean. We meet at the park gates, split into small groups and finish with a hot drink together.",
        lookFor: [
            "Enjoying being outdoors in any weather",
            "Caring about your local area",
            "Families and friends are welcome"
        ],
        commitment: [
            "A weekend morning",
            "2 hours per session",
            "Collecting and sorting litter"
        ],
        skills: ["Teamwork", "Environmental awareness", "Communication"],
        volunteeringType: "Unpaid, weekend volunteering. Come solo or as a group, children welcome with an adult.",
        location: "Leazes Park, Newcastle/NE",
        address: "Leazes Park, Richardson Rd, Newcastle upon Tyne",
        lat: 54.9805, lng: -1.6225,
        email: "tidy@example.org",
        telephone: "0191 498 0003",
        deadline: "15 December 2026",
        places: 8,
        slots: [
            { date: "2026-12-05", time: "10:00 - 12:00" },
            { date: "2026-12-13", time: "10:00 - 12:00" }
        ]
    },
    {
        id: "transport",
        title: "Transport Scheme",
        organisation: "Tyneside Community Transport",
        image: "../filter/images/transport.jpg",
        description:
            "Help elderly and vulnerable residents travel safely to medical appointments, shops and community " +
            "activities. You will drive one of our accessible minibuses and help passengers on and off.",
        lookFor: [
            "A full UK driving licence (held for 2+ years)",
            "A DBS check (we arrange this for you)",
            "Patience and a calm, kind manner"
        ],
        commitment: [
            "One weekday shift",
            "3 hours per shift",
            "Driving and helping passengers"
        ],
        skills: ["Safe driving", "Communication", "Supporting older people", "Reliability"],
        volunteeringType: "Unpaid, weekday volunteering. Individual volunteers only.",
        location: "Heaton, Newcastle/NE",
        address: "Heaton Road, Newcastle upon Tyne",
        lat: 54.9775, lng: -1.5850,
        email: "transport@example.org",
        telephone: "0191 498 0004",
        deadline: "10 January 2027",
        places: 12,
        slots: [
            { date: "2027-01-04", time: "09:00 - 12:00" },
            { date: "2027-01-06", time: "13:00 - 16:00" }
        ]
    },
    {
        id: "football",
        title: "Football Game",
        organisation: "Newcastle Community Sports",
        image: "../filter/images/football.jpg",
        description:
            "Help organise a local football game, support participants and promote teamwork within " +
            "the community. You will help set up the pitch, welcome players and keep the game running smoothly.",
        lookFor: [
            "Enjoying sport and being outdoors",
            "Friendly and encouraging with players of all ages",
            "No football skills needed"
        ],
        commitment: [
            "One Saturday afternoon",
            "3 hours per session",
            "Setting up, helping players and tidying up"
        ],
        skills: ["Teamwork", "Communication", "Event organising", "Leadership"],
        volunteeringType: "Unpaid, weekend volunteering. Come solo or as a group.",
        location: "Leazes Park, Newcastle/NE",
        address: "Leazes Park, Richardson Rd, Newcastle upon Tyne",
        lat: 54.9818, lng: -1.6262,
        email: "sports@example.org",
        telephone: "0191 498 0005",
        deadline: "30 January 2027",
        places: 10,
        slots: [
            { date: "2027-01-16", time: "13:00 - 16:00" },
            { date: "2027-01-30", time: "13:00 - 16:00" }
        ]
    }
];

function findOpportunity(id) {
    return OPPORTUNITIES.find(o => o.id === id) || null;
}

// "2027-01-09" + "10:00 - 13:00"  ->  "Sat 9 Jan 2027, 10:00 - 13:00"
function slotLabel(slot) {
    const d = new Date(slot.date + "T00:00:00");
    const text = d.toLocaleDateString("en-GB", {
        weekday: "short", day: "numeric", month: "short", year: "numeric"
    });
    return text + ", " + slot.time;
}
