'use client';

import { useState, useEffect } from 'react';
import { 
  connectWallet, 
  disconnectWallet, 
  isWalletConnected, 
  getUserAddress,
  registerPermission,
  createSessionSbtc,
  createSessionUsdcx,
  executePaymentSbtc,
  executePaymentUsdcx,
  claimRefundSbtc,
  claimRefundUsdcx,
  closeSessionSbtc,
  closeSessionUsdcx,
  CONTRACT_ADDRESS,
  CONTRACT_NAME,
  SBTC_TOKEN,
} from './wallet';

const CORE_API = 'https://api.testnet.hiro.so';

type TokenType = 'sBTC' | 'USDCx';

interface Session {
  sessionId: number;
  principal: string;
  turnkeySubOrg: string;
  tokenType: TokenType;
  allowance: number;
  spent: number;
  expiryBlock: number;
  isActive: boolean;
  recipient: string;
}

interface Activity {
  id: number;
  type: 'session_created_sbtc' | 'session_created_usdcx' | 'payment' | 'refund' | 'closed';
  sessionId: number;
  tokenType?: TokenType;
  amount?: number;
  recipient?: string;
  timestamp: number;
  txId?: string;
  status: 'pending' | 'success' | 'failed';
}

interface Policy {
  maxSatsPerRequest: number;
  totalBudgetSats: number;
  allowedContracts: string[];
  sessionDurationBlocks: number;
}

interface Agent {
  id: string;
  name: string;
  policy: Policy;
  status: 'active' | 'revoked';
  publicKey?: string;
}

declare global {
  interface Window {
    LeatherProvider?: {
      request: (method: string, params?: any) => Promise<any>;
    };
  }
}

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [view, setView] = useState<'sessions' | 'agents'>('sessions');
  
  useEffect(() => {
    const addr = getUserAddress();
    if (addr) {
      setWalletAddress(addr);
      setConnected(true);
      loadAgents();
    }
  }, []);

  async function loadAgents() {
    try {
      const res = await fetch('http://localhost:3000/api/agents');
      const data = await res.json();
      setAgents(data.agents || []);
    } catch (e) {
      console.error('Failed to load agents:', e);
    }
  }

  function handleConnect() {
    connectWallet();
  }

  function handleDisconnect() {
    disconnectWallet();
  }

  async function handleCreateAgent() {
    const name = (document.getElementById('agentName') as HTMLInputElement)?.value;
    if (!name) {
      alert('Please enter an agent name');
      return;
    }
    
    try {
      const res = await fetch('http://localhost:3000/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          policy: {
            maxSatsPerRequest: 10000,
            totalBudgetSats: 1000000,
            allowedContracts: [],
            sessionDurationBlocks: 500,
          }
        })
      });
      const data = await res.json();
      
      if (data.agent) {
        alert(`Agent created!\n\nPublic Key: ${data.agent.publicKey}\n\nCOPY THIS KEY - You need it for registering permission!`);
        loadAgents();
      } else if (data.error) {
        alert('Error: ' + data.error + '\n\nNote: Turnkey may not be configured on the server.');
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }

  async function handleRegisterPermission() {
    const pubKey = (document.getElementById('permissionKey') as HTMLInputElement)?.value;
    if (!pubKey) {
      alert('Please enter a public key');
      return;
    }

    try {
      await registerPermission(pubKey, (txId) => {
        alert(`Permission registered! TX: ${txId}`);
      }, () => {
        alert('Transaction cancelled');
      });
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }

  async function handleCreateSession() {
    const agentSelect = document.getElementById('agentSelect') as HTMLSelectElement;
    const pubKeyInput = document.getElementById('sessionPubKey') as HTMLInputElement;
    const tokenSelect = document.getElementById('tokenSelect') as HTMLSelectElement;
    const allowanceInput = document.getElementById('allowance') as HTMLInputElement;
    const durationInput = document.getElementById('duration') as HTMLInputElement;
    const recipientInput = document.getElementById('recipient') as HTMLInputElement;

    const agentId = agentSelect?.value;
    const pubKey = pubKeyInput?.value;
    const tokenType = tokenSelect?.value as TokenType;
    const allowance = parseInt(allowanceInput?.value || '0');
    const duration = parseInt(durationInput?.value || '0');
    const recipient = recipientInput?.value;

    if (!agentId || !pubKey || !recipient) {
      alert('Please fill all fields');
      return;
    }

    try {
      if (tokenType === 'sBTC') {
        await createSessionSbtc(agentId, pubKey, allowance, duration, recipient, (txId) => {
          alert(`Session created! TX: ${txId}`);
        }, () => {});
      } else {
        await createSessionUsdcx(agentId, pubKey, allowance, duration, recipient, (txId) => {
          alert(`Session created! TX: ${txId}`);
        }, () => {});
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }

  async function handlePayment(sessionId: number, tokenType: TokenType) {
    const amountInput = document.getElementById('paymentAmount') as HTMLInputElement;
    const amount = parseInt(amountInput?.value || '0');

    if (!amount) {
      alert('Please enter amount');
      return;
    }

    try {
      if (tokenType === 'sBTC') {
        await executePaymentSbtc(sessionId, amount, (txId) => {
          alert(`Payment sent! TX: ${txId}`);
        }, () => {});
      } else {
        await executePaymentUsdcx(sessionId, amount, (txId) => {
          alert(`Payment sent! TX: ${txId}`);
        }, () => {});
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }

  async function handleCloseSession(sessionId: number, tokenType: TokenType) {
    if (!confirm('Close this session? Remaining funds will be refunded.')) return;

    try {
      if (tokenType === 'sBTC') {
        await closeSessionSbtc(sessionId, (txId) => {
          alert(`Session closed! TX: ${txId}`);
        }, () => {});
      } else {
        await closeSessionUsdcx(sessionId, (txId) => {
          alert(`Session closed! TX: ${txId}`);
        }, () => {});
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }

  if (!connected) {
    return (
      <main style={{ minHeight: '100vh', background: '#0a0a0a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ fontSize: '3rem', marginBottom: '1rem' }}>AETHER Protocol</h1>
          <p style={{ color: '#888', marginBottom: '2rem' }}>Non-custodial M2M payments for AI agents</p>
          <button onClick={handleConnect} style={{ background: '#f7931a', color: '#000', border: 'none', padding: '1rem 2rem', borderRadius: '8px', fontSize: '1.25rem', fontWeight: 'bold', cursor: 'pointer' }}>
            Connect Wallet
          </button>
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', background: '#0a0a0a', color: '#fff', padding: '2rem', fontFamily: 'system-ui' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>AETHER Protocol</h1>
          <p style={{ color: '#888', margin: '0.5rem 0 0' }}>{walletAddress}</p>
        </div>
        <button onClick={handleDisconnect} style={{ background: 'transparent', border: '1px solid #333', color: '#888', padding: '0.5rem 1rem', borderRadius: '4px', cursor: 'pointer' }}>
          Disconnect
        </button>
      </header>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <button onClick={() => setView('sessions')} style={{ background: view === 'sessions' ? '#f7931a' : 'transparent', color: view === 'sessions' ? '#000' : '#888', border: '1px solid #333', padding: '0.75rem 1.5rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
          Sessions
        </button>
        <button onClick={() => setView('agents')} style={{ background: view === 'agents' ? '#f7931a' : 'transparent', color: view === 'agents' ? '#000' : '#888', border: '1px solid #333', padding: '0.75rem 1.5rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
          Agents
        </button>
      </div>

      {view === 'agents' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem' }}>
            <h2>Create Agent</h2>
            <input id="agentName" type="text" placeholder="Agent name" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }} />
            <button onClick={handleCreateAgent} style={{ width: '100%', background: '#f7931a', color: '#000', border: 'none', padding: '1rem', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
              Create Agent (via Turnkey)
            </button>
          </div>

          <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem' }}>
            <h2>Your Agents</h2>
            {agents.length === 0 ? (
              <p style={{ color: '#666' }}>No agents</p>
            ) : (
              agents.map(agent => (
                <div key={agent.id} style={{ background: '#0a0a0a', borderRadius: '8px', padding: '1rem', marginBottom: '1rem' }}>
                  <strong>{agent.name}</strong>
                  <p style={{ color: '#888', fontSize: '0.75rem', wordBreak: 'break-all' }}>
                    Key: {agent.publicKey || 'N/A'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {view === 'sessions' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          <div>
            <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem', marginBottom: '2rem' }}>
              <h2>Register Permission</h2>
              <p style={{ color: '#666', fontSize: '0.875rem' }}>Required before creating a session</p>
              <input id="permissionKey" type="text" placeholder="Turnkey public key" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem', fontFamily: 'monospace' }} />
              <button onClick={handleRegisterPermission} style={{ width: '100%', background: '#4caf50', color: '#fff', border: 'none', padding: '1rem', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                Register Permission
              </button>
            </div>

            <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem' }}>
              <h2>Create Session</h2>
              <select id="agentSelect" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }}>
                <option value="">Select Agent</option>
                {agents.filter(a => a.status === 'active').map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <input id="sessionPubKey" type="text" placeholder="Public Key" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem', fontFamily: 'monospace' }} />
              <select id="tokenSelect" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }}>
                <option value="sBTC">sBTC</option>
                <option value="USDCx">USDCx</option>
              </select>
              <input id="allowance" type="number" placeholder="Allowance" defaultValue="10000" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }} />
              <input id="duration" type="number" placeholder="Duration (blocks)" defaultValue="500" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }} />
              <input id="recipient" type="text" placeholder="Recipient address" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }} />
              <button onClick={handleCreateSession} style={{ width: '100%', background: '#f7931a', color: '#000', border: 'none', padding: '1rem', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                Create Session
              </button>
            </div>
          </div>

          <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem' }}>
            <h2>Active Sessions</h2>
            <p style={{ color: '#666' }}>Sessions will appear here after creation</p>
            <p style={{ color: '#888', fontSize: '0.875rem' }}>
              Contract: {CONTRACT_ADDRESS}.{CONTRACT_NAME}
            </p>
            <div style={{ marginTop: '1rem' }}>
              <input id="paymentAmount" type="number" placeholder="Amount" defaultValue="1000" style={{ width: '100%', padding: '0.75rem', background: '#0a0a0a', border: '1px solid #333', borderRadius: '8px', color: '#fff', marginBottom: '1rem' }} />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
