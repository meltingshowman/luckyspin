import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatUSDC, formatDistanceToNow, shortAddr } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "createRound", type: "function", stateMutability: "nonpayable", inputs: [{ name: "ticketPrice", type: "uint256" }, { name: "durationHours", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "enter", type: "function", stateMutability: "payable", inputs: [{ name: "roundId", type: "uint256" }, { name: "count", type: "uint256" }], outputs: [] },
  { name: "spin", type: "function", stateMutability: "nonpayable", inputs: [{ name: "roundId", type: "uint256" }], outputs: [] },
  { name: "getRound", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "tuple", components: [{ name: "ticketPrice", type: "uint256" }, { name: "pool", type: "uint256" }, { name: "ticketCount", type: "uint256" }, { name: "winner", type: "address" }, { name: "spun", type: "bool" }, { name: "createdAt", type: "uint256" }, { name: "deadline", type: "uint256" }] }] },
  { name: "myTickets", type: "function", stateMutability: "view", inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "totalRounds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#fdba74";

export default function App() {
  const { address } = useAccount();
  const [roundId, setRoundId] = useState("0");
  const [ticketCount, setTicketCount] = useState(1);
  const [newPrice, setNewPrice] = useState("0.001");
  const [newHours, setNewHours] = useState(24);
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [showCreate, setShowCreate] = useState(false);

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: total, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalRounds" });
  const { data: roundData, refetch: refetchRound } = useReadContract({ address: ADDR, abi: ABI, functionName: "getRound", args: roundId !== "" ? [BigInt(roundId)] : undefined, query: { enabled: roundId !== "" } });
  const { data: myTicketCount } = useReadContract({ address: ADDR, abi: ABI, functionName: "myTickets", args: roundId !== "" && address ? [BigInt(roundId), address] : undefined, query: { enabled: roundId !== "" && !!address } });

  useEffect(() => {
    if (total && !roundId) setRoundId((Number(total) - 1).toString());
  }, [total]);
  useEffect(() => { if (isSuccess) { refetch(); refetchRound(); setTxHash(undefined); } }, [isSuccess]);

  const r = roundData as any;
  const now = Math.floor(Date.now() / 1000);
  const expired = r ? now >= Number(r.deadline) : false;
  const totalNum = Number(total ?? 0);

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>🎰 LuckySpin</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total?.toString() ?? "0"} rounds played</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {Array.from({ length: Math.min(totalNum, 5) }, (_, i) => totalNum - 1 - i).filter(i => i >= 0).map(i => (
            <button key={i} onClick={() => setRoundId(i.toString())} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: roundId === i.toString() ? ACCENT : "#1e293b", color: roundId === i.toString() ? "#000" : "#fff", fontWeight: 600, fontSize: 13 }}>#{i}</button>
          ))}
        </div>

        {r && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20, marginBottom: 16, textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>🎰</div>
            <div style={{ fontSize: 28, fontWeight: 700, color: ACCENT, marginBottom: 4 }}>{formatUSDC(r.pool)} USDC</div>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>Prize Pool • {r.ticketCount.toString()} tickets sold</div>
            {r.spun ? (
              <div>
                <div style={{ color: "#4ade80", fontWeight: 700, fontSize: 16, marginBottom: 4 }}>🏆 Winner!</div>
                <div style={{ color: "#e2e8f0", fontSize: 14 }}>{shortAddr(r.winner)}</div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 12, color: expired ? "#ef4444" : "#fbbf24", marginBottom: 12 }}>
                  {expired ? "⏰ Ended — ready to spin!" : `⏳ Ends ${formatDistanceToNow(Number(r.deadline))}`}
                </div>
                <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 12 }}>Ticket: {formatUSDC(r.ticketPrice)} USDC {myTicketCount ? `• You have ${myTicketCount.toString()} tickets` : ""}</div>
                {!expired && address && (
                  <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center" }}>
                    <input value={ticketCount} onChange={e => setTicketCount(Number(e.target.value))} type="number" min={1} max={100} style={{ width: 60, background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "6px 8px", color: "#e2e8f0", fontSize: 13, textAlign: "center" }} />
                    <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "enter", args: [BigInt(roundId), BigInt(ticketCount)], value: r.ticketPrice * BigInt(ticketCount) }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "8px 20px", background: ACCENT, color: "#000", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
                      {isPending ? "..." : `Buy ${ticketCount} Ticket${ticketCount > 1 ? "s" : ""}`}
                    </button>
                  </div>
                )}
                {expired && r.ticketCount > 0 && (
                  <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "spin", args: [BigInt(roundId)] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "10px 30px", background: ACCENT, color: "#000", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 16 }}>
                    {isPending ? "Spinning..." : "🎰 SPIN!"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {address && (
          <div>
            <button onClick={() => setShowCreate(!showCreate)} style={{ width: "100%", padding: 10, background: "#1e293b", color: "#94a3b8", border: "1px solid #334155", borderRadius: 8, cursor: "pointer", fontSize: 13 }}>
              {showCreate ? "▲ Hide" : "▼ Create New Round"}
            </button>
            {showCreate && (
              <div style={{ background: "#1e293b", borderRadius: 12, padding: 16, marginTop: 8 }}>
                <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 12, marginBottom: 4 }}>Ticket Price (USDC)</div>
                    <input value={newPrice} onChange={e => setNewPrice(e.target.value)} type="number" step="0.001" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "7px 10px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 12, marginBottom: 4 }}>Duration: <span style={{ color: ACCENT }}>{newHours}h</span></div>
                    <input type="range" min={1} max={168} value={newHours} onChange={e => setNewHours(Number(e.target.value))} style={{ width: "100%", accentColor: ACCENT, marginTop: 8 }} />
                  </div>
                </div>
                <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "createRound", args: [parseEther(newPrice), BigInt(newHours)] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ width: "100%", padding: 10, background: ACCENT, color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
                  Create Round
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
