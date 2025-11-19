"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";

// --- CONFIGURAÇÕES DO JOGO ---
const RUNE_WEIGHTS = [
    { value: 0, weight: 6 }, { value: 1, weight: 6 }, { value: 2, weight: 6 }, { value: 3, weight: 6 },
    { value: 4, weight: 4 }, { value: 5, weight: 4 }, { value: 6, weight: 4 },
    { value: 7, weight: 2 }, { value: 8, weight: 2 }, { value: 9, weight: 2 },
];

const MAX_HAND_SIZE = 6;
const INITIAL_ESSENCE = 5;
const INITIAL_HP = 10;
const ENEMY_INITIAL_HP = 30;

const ESSENCE_COST_REROLL = 2;
const ESSENCE_COST_EXTRA_RUNE = 1;

// --- FUNÇÕES ---
const drawRune = () => {
    const totalWeight = RUNE_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);
    let random = Math.floor(Math.random() * totalWeight);

    for (const item of RUNE_WEIGHTS) {
        if (random < item.weight) {
            return { id: crypto.randomUUID(), value: item.value, selected: false };
        }
        random -= item.weight;
    }
    return { id: crypto.randomUUID(), value: 0, selected: false };
};

const createInitialHand = () =>
    Array.from({ length: MAX_HAND_SIZE }, () => drawRune());

const generateOperation = () => {
    const ops = [
        { symbol: "+", minResult: 5, maxResult: 20 },
        { symbol: "*", minResult: 4, maxResult: 25 },
        { symbol: "-", minResult: 5, maxResult: 15 },
    ];
    const opConfig = ops[Math.floor(Math.random() * ops.length)];
    const { symbol } = opConfig;

    let num1 = 0, num2 = 0, result = 0;

    if (symbol === "+") {
        num1 = Math.floor(Math.random() * 10) + 1;
        num2 = Math.floor(Math.random() * 10) + 1;
        result = num1 + num2;
    } else if (symbol === "*") {
        num1 = Math.floor(Math.random() * 4) + 2;
        num2 = Math.floor(Math.random() * 4) + 2;
        result = num1 * num2;
    } else {
        num1 = Math.floor(Math.random() * 15) + 10;
        num2 = Math.floor(Math.random() * (num1 - 4)) + 1;
        result = num1 - num2;
    }

    if (result > opConfig.maxResult || result < opConfig.minResult) {
        return generateOperation();
    }

    return {
        formula: `${num1} ${symbol} ${num2}`,
        result,
        type: symbol,
    };
};

const runesToNumber = (selectedRunes) =>
    parseInt(selectedRunes.map(r => r.value).join(""), 10) || 0;

// --- COMPONENTE PRINCIPAL ---
export default function Game() {
    const [hand, setHand] = useState([]);
    const [essence, setEssence] = useState(INITIAL_ESSENCE);
    const [playerHP, setPlayerHP] = useState(INITIAL_HP);
    const [enemyHP, setEnemyHP] = useState(ENEMY_INITIAL_HP);
    const [currentOperation, setCurrentOperation] = useState(null);
    const [message, setMessage] = useState("Aguarde... Carregando runas do abismo.");
    const [isGameOver, setIsGameOver] = useState(false);
    const [isClientLoaded, setIsClientLoaded] = useState(false);

    const selectedRunes = useMemo(() => hand.filter(r => r.selected), [hand]);
    const resultInput = useMemo(() => runesToNumber(selectedRunes), [selectedRunes]);

    const replenishHand = useCallback(() => {
        setHand(prev => {
            const missing = MAX_HAND_SIZE - prev.length;
            return [...prev, ...Array.from({ length: missing }, drawRune)];
        });
    }, []);

    useEffect(() => {
        setHand(createInitialHand());
        setCurrentOperation(generateOperation());
        setMessage("Selecione runas para invocar o resultado do feitiço.");
        setIsClientLoaded(true);
    }, []);

    const handleRuneClick = (id) => {
        if (isGameOver) return;
        setHand(prev =>
            prev.map(r => r.id === id ? { ...r, selected: !r.selected } : r)
        );
    };

    const submitSolution = () => {
        if (!currentOperation || isGameOver) return;
        if (selectedRunes.length === 0) {
            setMessage("Selecione pelo menos uma runa!");
            return;
        }

        const expected = currentOperation.result;
        const used = selectedRunes.length;
        let damage = 0;

        if (resultInput === expected) {
            damage = 5 + Math.floor(used / 2);
            if (currentOperation.type === "*") damage *= 1.5;

            toast.success(
                `Feitiço Conjurado! Causou ${Math.round(damage)} de dano.`
            );

            setEssence(e => e + 1);
            setEnemyHP(hp => Math.max(0, hp - Math.round(damage)));
        } else {
            const diff = Math.abs(resultInput - expected);

            if (diff <= 3) {
                damage = 1;
                toast.error(`Cálculo incorreto (${resultInput}). Dano fraco.`);
            } else {
                const heal = 2;
                setEnemyHP(h => Math.min(ENEMY_INITIAL_HP, h + heal));
                damage = -heal;
                toast.error(`Falha crítica! O inimigo recuperou ${heal} HP.`);
            }

            setEssence(e => Math.max(0, e - 1));
            setPlayerHP(hp => Math.max(0, hp - 1));
        }

        setHand(prev => prev.filter(r => !r.selected));

        if (enemyHP - damage <= 0) {
            setIsGameOver(true);
            toast.success("Vitória! A fenda foi selada!");
            return;
        }

        if (playerHP <= 1) {
            setIsGameOver(true);
            toast.error("A fenda te consumiu. Fim de jogo.");
            return;
        }

        setTimeout(() => {
            setCurrentOperation(generateOperation());
            replenishHand();
            if (!isGameOver) setMessage("Nova fenda aberta. Prepare seu feitiço.");
        }, 1500);
    };

    const handleReroll = () => {
        if (essence < ESSENCE_COST_REROLL || isGameOver) return;
        setEssence(e => e - ESSENCE_COST_REROLL);
        setHand([]);
        replenishHand();
        toast(`Mão reembaralhada (-${ESSENCE_COST_REROLL}).`);
    };

    const handleBuyRune = () => {
        if (essence < ESSENCE_COST_EXTRA_RUNE || isGameOver) return;
        setEssence(e => e - ESSENCE_COST_EXTRA_RUNE);
        setHand(prev => [...prev, drawRune()]);

        toast(`Runa extra adicionada (-${ESSENCE_COST_EXTRA_RUNE}).`, {
            classNames: {
                toast: "bg-green-600 text-white border border-green-700",
                title: "text-white",
                description: "text-gray-100",
            },
        });
    };

    if (!isClientLoaded) {
        return (
            <div
                className="min-h-screen flex items-center justify-center"
                style={{
                    minHeight: "100vh",
                    width: "100vw",
                    backgroundImage:
                        "radial-gradient(circle at 50% 70%, #8f5a54, #572924, #2b1f1f)",
                }}
            >
                <Badge variant="outline" className="text-xl font-cinzel text-[#F6D3B7]">
                    <Spinner />
                    Invocando as runas...
                </Badge>
            </div>
        );
    }

    return (
        <div
            className="min-h-screen flex flex-col p-4 bg-[radial-gradient(circle_at_50%_70%,#AB8480,#6E4844,#2e1414ff)]"
        >
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Inter:wght@400;600&display=swap');
                .font-cinzel { font-family: 'Cinzel', serif; }

                .rune-card {
                    transition: transform 0.2s ease-out, box-shadow 0.2s ease-out, margin 0.2s ease-out;
                    margin: 10px;
                    z-index: 1;
                }
                .rune-card:hover {
                    transform: translateY(-20px) scale(1.1);
                    box-shadow: 0 15px 25px -5px rgba(243,180,122,0.7);
                    z-index: 10;
                }
                .rune-card.selected {
                    border: 4px solid #d4a07bff;
                    background: #1f2937;
                    transform: translateY(-30px) scale(1.15);
                    box-shadow: 0 0 20px 8px rgba(238,172,125,0.8);
                    z-index: 15;
                }
            `}</style>

            <header className="text-center mb-6 pt-4">
                <h1 className="text-5xl font-cinzel text-[#F6D3B7] drop-shadow-lg">
                    Runas do Abismo
                </h1>
                <p className="text-gray-300 mt-2">
                    A matemática é a chave para selar as Fendas Dimensionais
                </p>
            </header>

            <div className="flex justify-between items-center bg-[#361F1E] p-3 rounded-xl shadow-lg mb-6 max-w-4xl mx-auto w-full">
                <div className="flex flex-col text-left">
                    <span className="text-lg font-bold text-[#F6D3B7]">
                        HP Jogador: {playerHP}/{INITIAL_HP}
                    </span>
                    <span className="text-lg font-bold text-[#F6D3B7]">Essência: {essence}</span>
                </div>

                <span className="text-lg font-bold text-[#F6D3B7]">
                    HP Fenda: {enemyHP}/{ENEMY_INITIAL_HP}
                </span>
            </div>

            <main className="flex flex-col items-center flex-grow max-w-4xl mx-auto w-full">
                <div className="bg-[#361F1E] p-6 rounded-2xl shadow-2xl border border-[#F6D3B7]/50 w-full text-center mb-8">
                    <h2 className="text-xl font-cinzel text-[#F6D3B7] mb-2">
                        Feitiço a Conjurar
                    </h2>

                    <p className="text-6xl font-extrabold text-white mb-4 font-mono">
                        {currentOperation?.formula} ={" "}
                        <span className="text-yellow-400"></span>
                    </p>

                    <div className="mt-4 p-3 bg-gray-900 rounded-lg border border-gray-700">
                        <p className="text-lg text-[#F6D3B7]">
                            Sua Solução:{" "}
                            <span className="font-mono text-2xl text-green-400">{resultInput}</span>

                            {selectedRunes.length > 0 && (
                                <span className="text-sm text-gray-500 ml-2">
                                    ({selectedRunes.length} runas usadas)
                                </span>
                            )}
                        </p>
                    </div>
                </div>

                <div
                    className={`p-3 rounded-lg w-full text-center font-semibold text-lg ${
                        isGameOver
                            ? "bg-red-700/80 text-white"
                            : "bg-gray-700/80 text-gray-200"
                    }`}
                >
                    {message}
                </div>

                <div className="flex space-x-4 mt-6 mb-8">
                    <button
                        onClick={submitSolution}
                        disabled={isGameOver || selectedRunes.length === 0}
                        className="px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:text-gray-400 text-white font-bold rounded-full shadow-lg transform hover:scale-105 transition duration-200"
                    >
                        Conjurar Feitiço
                    </button>

                    <button
                        onClick={handleReroll}
                        disabled={isGameOver || essence < ESSENCE_COST_REROLL}
                        className="px-4 py-3 bg-[#87563E] hover:bg-[#A16F56] disabled:bg-gray-600 disabled:text-gray-400 text-white font-bold rounded-full shadow-lg transform hover:scale-105 transition duration-200 text-sm"
                    >
                        Reembaralhar ({ESSENCE_COST_REROLL})
                    </button>

                    <button
                        onClick={handleBuyRune}
                        disabled={isGameOver || essence < ESSENCE_COST_EXTRA_RUNE}
                        className="px-4 py-3 bg-[#A16F56] hover:bg-[#87563E] disabled:bg-gray-600 disabled:text-gray-400 text-white font-bold rounded-full shadow-lg transform hover:scale-105 transition duration-200 text-sm"
                    >
                        Comprar Runa ({ESSENCE_COST_EXTRA_RUNE})
                    </button>
                </div>
            </main>

            <footer className="mt-auto p-4 bg-[#361F1E]/80 rounded-t-2xl shadow-inner border-t border-[#F6D3B7]">
                <h3 className="text-xl font-cinzel text-[#F6D3B7] mb-3 text-center">
                    Sua Mão ({hand.length}/{MAX_HAND_SIZE})
                </h3>

                <div className="flex flex-wrap justify-center -space-x-8">
                    {hand.map((rune, index) => (
                        <div
                            key={rune.id}
                            onClick={() => handleRuneClick(rune.id)}
                            style={{ zIndex: rune.selected ? 15 : index + 1 }}
                            className={`rune-card w-20 h-28 flex flex-col items-center justify-center rounded-xl cursor-pointer transition duration-200 ease-in-out 
                                ${rune.selected
                                    ? "selected"
                                    : "bg-gray-700 border-gray-600 hover:bg-gray-600"} 
                                border-2 shadow-xl p-3 select-none`}
                        >
                            <span
                                className={`text-5xl font-bold font-cinzel ${
                                    rune.value > 6
                                        ? "text-red-500"
                                        : rune.value > 3
                                        ? "text-yellow-300"
                                        : "text-green-300"
                                }`}
                            >
                                {rune.value}
                            </span>

                            <span className="text-xs mt-1 text-gray-400">
                                {rune.value > 6 ? "Rara" : rune.value > 3 ? "Média" : "Comum"}
                            </span>
                        </div>
                    ))}
                </div>
            </footer>
        </div>
    );
}
