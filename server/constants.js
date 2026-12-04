// Values shared by the server (and sent to the pages through /api/meta),
// so every page and every check uses the same lists.

export const CATEGORIES = [
    { id: "community", label: "Community Service" },
    { id: "children",  label: "Children" },
    { id: "wildlife",  label: "Wildlife and Animals" },
    { id: "education", label: "Education and employment" },
    { id: "sports",    label: "Sports" },
    { id: "health",    label: "Health and social care" },
    { id: "tech",      label: "Digital and Technology" },
    { id: "creative",  label: "Creative Arts" }
];

export const LEVELS = [
    { id: "beginner",    label: "No experience needed" },
    { id: "experienced", label: "Some experience needed" }
];

export const GROUP_TYPES = [
    { id: "individual", label: "Individuals only" },
    { id: "group",      label: "Groups only" },
    { id: "both",       label: "Individuals and groups" }
];

export const PAYMENTS = [
    { id: "unpaid",   label: "Unpaid" },
    { id: "expenses", label: "Expenses covered" }
];

// One set of status values for the whole site.
export const APPLICATION_STATUSES = ["pending", "accepted", "rejected"];
export const OPPORTUNITY_STATUSES = ["draft", "published", "closed"];

// Pictures an organisation can pick without uploading its own.
export const PRESET_IMAGES = [
    { id: "/images/opp-gardening.jpg",       label: "Gardening" },
    { id: "/images/opp-soup-kitchen.jpg",    label: "Food and meals" },
    { id: "/images/opp-litter-picking.jpg",  label: "Litter picking" },
    { id: "/images/opp-transport.jpg",       label: "Transport" },
    { id: "/images/opp-football.jpg",        label: "Sport" },
    { id: "/images/opp-animals.jpg",         label: "Animals" },
    { id: "/images/opp-digital.jpg",         label: "Technology" },
    { id: "/images/opp-children.jpg",        label: "Children" },
    { id: "/images/opp-arts.jpg",            label: "Arts" }
];

export const TIME_ZONE = "Europe/London";
