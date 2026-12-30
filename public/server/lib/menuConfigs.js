// Oracle
export const ORACLE_CONFIG = {
    costs: [7, 11, 19, 34, 65, 128, 253, 2503],
    cooldown: 30 * 60 * 1000,
};

// Assembler
export const ASSEMBLER_CONFIG = {
    recipes: [
        {
            inputs: [
                { name: "Fire Sand", amount: 2 },
                { name: "Stick", amount: 1 },
            ],

            outputs: [
                { name: "Torch", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Zinc", amount: 2 },
                { name: "Copper", amount: 1 },
            ],

            outputs: [
                { name: "Purple Saxifrage", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Rock", amount: 999 },
            ],

            outputs: [
                { name: "Moon", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Icicle", amount: 2 },
                { name: "Rock", amount: 4 },
                { name: "Ice Crystal", amount: 2 },
                { name: "Snow", amount: 4 },
            ],

            outputs: [
                { name: "Hail", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Ice Shard", amount: 4 },
                { name: "Frostflower", amount: 1 },
            ],

            outputs: [
                { name: "Glacial Core", amount: 1 },
            ],
        },

        {
            inputs: [
                { name: "Ice Shard", amount: 3 },
                { name: "Frozen Pinecone", amount: 2 },
            ],

            outputs: [
                { name: "Permafrost", amount: 1 },
            ],
        },
    ],
};