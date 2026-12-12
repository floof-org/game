// Oracle
export const ORACLE_CONFIG = {
    costs: [7, 11, 19, 34, 65, 128, 253, 2503],
    cooldown: 28 * 60 * 1000,
};

// Assembler
export const ASSEMBLER_CONFIG = {
    recipes: [
        {
            inputs: [
                { name: "Sand", amount: 1 },
                { name: "Glass", amount: 1 },
                { name: "Dust", amount: 1 },
            ],

            outputs: [
                { name: "Heavy", amount: 2 },
                { name: "Stick", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Leaf", amount: 3 },
                { name: "Stick", amount: 2 },
            ],

            outputs: [
                { name: "Yucca", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Rock", amount: 2 },
                { name: "Sand", amount: 4 },
            ],

            outputs: [
                { name: "Glass", amount: 3 },
            ],
        },
    ],
};