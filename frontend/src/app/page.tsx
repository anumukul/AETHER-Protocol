'use client';

import { useState, useEffect } from 'react';

const CONTRACT_ADDRESS = 'ST2EVSFTY19K398SQB0GSNHNJFHQXJ4RFWFGMF5TR';
const CONTRACT_NAME = 'aether-session-registry';
const SBTC_TOKEN = 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token';
const CORE_API = 'https://api.testnet.hiro.so';

interface Session {
  sessionId: number;
  principal: string;
  turnkeySubOrg: string;
  allowance: number;
  spent: number;
  expiryBlock: number;
  isActive: boolean;
}

interface Activity {
  id: number;
  type: 'session_created' | 'payment' | 'refund' | 'closed';
  sessionId: number;
  amount?: number;
  recipient?: string;
  timestamp: number;
  txId?: string;
  status: 'pending' | 'success' | 'failed';
}

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Form state
  const [subOrgId, setSubOrgId] = useState('agent-001');
  const [allowance, setAllowance] = useState(1000000);
  const [duration, setDuration] = useState(500);
  const [recipient, setRecipient] = useState('');
  const [paymentAmount, setPaymentAmount] = useState(1000);

  useEffect(() => {
    const address = localStorage.getItem('walletAddress');
    if (address) {
      setWalletAddress(address);
      setConnected(true);
      fetchSessions();
    }
  }, []);

  async function fetchSessions() {
    try {
      const response = await fetch(
        `${CORE_API}/v2/contracts/call-read/${CONTRACT_ADDRESS}/${CONTRACT_NAME}/get-session-count`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        }
      );
      
      const data = await response.json();
      
      if (data.ok && data.result) {
        const decoded = Buffer.from(data.result, 'hex').toString('utf8');
        const parsed = JSON.parse(decoded);
        
        if (parsed.type === 7) {
          const count = parseInt(parsed.value.value, 10);
          const sessionList: Session[] = [];
          
          for (let i = 1; i <= count; i++) {
            const session = await getSession(i);
            if (session && session.principal === walletAddress) {
              sessionList.push(session);
            }
          }
          
          setSessions(sessionList);
        }
      }
    } catch (err) {
      console.error('Error fetching sessions:', err);
    }
  }

  async function getSession(sessionId: number): Promise<Session | null> {
    try {
      const response = await fetch(
        `${CORE_API}/v2/contracts/call-read/${CONTRACT_ADDRESS}/${CONTRACT_NAME}/get-session`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id: sessionId })
        }
      );
      
      const data = await response.json();
      
      if (data.ok && data.result) {
        const decoded = Buffer.from(data.result, 'hex').toString('utf8');
        const parsed = JSON.parse(decoded);
        
        if (parsed.type === 14) {
          return {
            sessionId,
            principal: parsed.value.principal.value,
            turnkeySubOrg: parsed.value.turnkey_sub_org.value,
            allowance: parseInt(parsed.value.allowance.value, 10),
            spent: parseInt(parsed.value.spent.value, 10),
            expiryBlock: parseInt(parsed.value.expiry_block.value, 10),
            isActive: parsed.value.is_active.value
          };
        }
      }
    } catch (err) {
      console.error('Error getting session:', err);
    }
    return null;
  }

  function connectWallet() {
    // For demo, we'll use a simple prompt
    // In production, use @stacks/connect
    const address = prompt('Enter your Leather wallet address (ST...):');
    if (address && address.startsWith('ST')) {
      localStorage.setItem('walletAddress', address);
      setWalletAddress(address);
      setConnected(true);
      fetchSessions();
    } else {
      setError('Invalid Stacks address');
    }
  }

  function disconnectWallet() {
    localStorage.removeItem('walletAddress');
    setWalletAddress('');
    setConnected(false);
    setSessions([]);
  }

  async function createSession() {
    setLoading(true);
    setError('');
    
    const activity: Activity = {
      id: Date.now(),
      type: 'session_created',
      sessionId: sessions.length + 1,
      amount: allowance,
      timestamp: Date.now(),
      status: 'pending'
    };
    
    setActivities(prev => [activity, ...prev]);
    
    // Simulate transaction
    setTimeout(() => {
      const newSession: Session = {
        sessionId: sessions.length + 1,
        principal: walletAddress,
        turnkeySubOrg: subOrgId,
        allowance,
        spent: 0,
        expiryBlock: 150000 + duration, // Approximate
        isActive: true
      };
      
      setSessions(prev => [...prev, newSession]);
      setActivities(prev => prev.map(a => 
        a.id === activity.id ? { ...a, status: 'success' as const } : a
      ));
      setLoading(false);
    }, 2000);
  }

  async function makePayment(sessionId: number) {
    setLoading(true);
    setError('');
    
    const activity: Activity = {
      id: Date.now(),
      type: 'payment',
      sessionId,
      amount: paymentAmount,
      recipient,
      timestamp: Date.now(),
      status: 'pending'
    };
    
    setActivities(prev => [activity, ...prev]);
    
    setTimeout(() => {
      setSessions(prev => prev.map(s => 
        s.sessionId === sessionId 
          ? { ...s, spent: s.spent + paymentAmount }
          : s
      ));
      setActivities(prev => prev.map(a => 
        a.id === activity.id ? { ...a, status: 'success' as const } : a
      ));
      setLoading(false);
    }, 2000);
  }

  async function closeSession(sessionId: number) {
    setLoading(true);
    
    const activity: Activity = {
      id: Date.now(),
      type: 'closed',
      sessionId,
      timestamp: Date.now(),
      status: 'pending'
    };
    
    setActivities(prev => [activity, ...prev]);
    
    setTimeout(() => {
      setSessions(prev => prev.map(s => 
        s.sessionId === sessionId 
          ? { ...s, isActive: false }
          : s
      ));
      setActivities(prev => prev.map(a => 
        a.id === activity.id ? { ...a, status: 'success' as const } : a
      ));
      setLoading(false);
    }, 2000);
  }

  async function claimRefund(sessionId: number) {
    setLoading(true);
    
    const session = sessions.find(s => s.sessionId === sessionId);
    const refundAmount = session ? session.allowance - session.spent : 0;
    
    const activity: Activity = {
      id: Date.now(),
      type: 'refund',
      sessionId,
      amount: refundAmount,
      timestamp: Date.now(),
      status: 'pending'
    };
    
    setActivities(prev => [activity, ...prev]);
    
    setTimeout(() => {
      setSessions(prev => prev.filter(s => s.sessionId !== sessionId));
      setActivities(prev => prev.map(a => 
        a.id === activity.id ? { ...a, status: 'success' as const } : a
      ));
      setLoading(false);
    }, 2000);
  }

  return (
    <main style={{ minHeight: '100vh', background: '#0a0a0a', color: '#fff', padding: '2rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem' }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 'bold', margin: 0 }}>
            AETHER <span style={{ color: '#f7931a' }}>Protocol</span>
          </h1>
          <p style={{ color: '#888', marginTop: '0.5rem' }}>
            Delegated Bitcoin for Autonomous Agents
          </p>
        </div>
        
        {!connected ? (
          <button
            onClick={connectWallet}
            style={{
              background: '#f7931a',
              color: '#000',
              border: 'none',
              padding: '1rem 2rem',
              borderRadius: '8px',
              fontSize: '1rem',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Connect Leather Wallet
          </button>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ color: '#888' }}>{walletAddress.slice(0, 10)}...</span>
            <button
              onClick={disconnectWallet}
              style={{
                background: '#333',
                color: '#fff',
                border: 'none',
                padding: '0.5rem 1rem',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              Disconnect
            </button>
          </div>
        )}
      </header>

      {error && (
        <div style={{ background: '#ff4444', color: '#fff', padding: '1rem', borderRadius: '8px', marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      {connected && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          {/* Left Column - Create Session */}
          <div>
            <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem', marginBottom: '2rem' }}>
              <h2 style={{ marginTop: 0 }}>Create Agent Session</h2>
              
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#888' }}>Agent / Sub-Org ID</label>
                <input
                  type="text"
                  value={subOrgId}
                  onChange={(e) => setSubOrgId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '1rem'
                  }}
                />
              </div>
              
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#888' }}>Allowance (sats)</label>
                <input
                  type="number"
                  value={allowance}
                  onChange={(e) => setAllowance(parseInt(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '1rem'
                  }}
                />
                <small style={{ color: '#666' }}>≈ {(allowance / 100000000).toFixed(8)} BTC</small>
              </div>
              
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#888' }}>Duration (blocks)</label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(parseInt(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '1rem'
                  }}
                />
              </div>
              
              <button
                onClick={createSession}
                disabled={loading}
                style={{
                  width: '100%',
                  background: loading ? '#666' : '#f7931a',
                  color: '#000',
                  border: 'none',
                  padding: '1rem',
                  borderRadius: '8px',
                  fontSize: '1rem',
                  fontWeight: 'bold',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? 'Creating...' : 'Create Session'}
              </button>
            </div>

            {/* Active Sessions */}
            <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem' }}>
              <h2 style={{ marginTop: 0 }}>Your Sessions</h2>
              
              {sessions.length === 0 ? (
                <p style={{ color: '#666' }}>No active sessions</p>
              ) : (
                sessions.map(session => (
                  <div key={session.sessionId} style={{ 
                    background: '#0a0a0a', 
                    borderRadius: '8px', 
                    padding: '1rem',
                    marginBottom: '1rem',
                    border: session.isActive ? '1px solid #f7931a' : '1px solid #333'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <strong>Session #{session.sessionId}</strong>
                      <span style={{ 
                        color: session.isActive ? '#4caf50' : '#666',
                        background: session.isActive ? 'rgba(76,175,80,0.2)' : 'transparent',
                        padding: '0.25rem 0.5rem',
                        borderRadius: '4px'
                      }}>
                        {session.isActive ? 'Active' : 'Closed'}
                      </span>
                    </div>
                    <p style={{ color: '#888', fontSize: '0.875rem', margin: '0.25rem 0' }}>
                      Agent: {session.turnkeySubOrg}
                    </p>
                    <p style={{ color: '#888', fontSize: '0.875rem', margin: '0.25rem 0' }}>
                      Allowance: {session.allowance.toLocaleString()} sats | Spent: {session.spent.toLocaleString()} sats
                    </p>
                    <p style={{ color: '#888', fontSize: '0.875rem', margin: '0.25rem 0' }}>
                      Remaining: {(session.allowance - session.spent).toLocaleString()} sats
                    </p>
                    
                    {session.isActive && (
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                        <input
                          type="text"
                          placeholder="Recipient address"
                          value={recipient}
                          onChange={(e) => setRecipient(e.target.value)}
                          style={{
                            flex: 1,
                            padding: '0.5rem',
                            background: '#1a1a1a',
                            border: '1px solid #333',
                            borderRadius: '4px',
                            color: '#fff',
                            fontSize: '0.875rem'
                          }}
                        />
                        <input
                          type="number"
                          placeholder="Amount"
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(parseInt(e.target.value))}
                          style={{
                            width: '80px',
                            padding: '0.5rem',
                            background: '#1a1a1a',
                            border: '1px solid #333',
                            borderRadius: '4px',
                            color: '#fff',
                            fontSize: '0.875rem'
                          }}
                        />
                        <button
                          onClick={() => makePayment(session.sessionId)}
                          disabled={loading || !recipient}
                          style={{
                            background: '#f7931a',
                            color: '#000',
                            border: 'none',
                            padding: '0.5rem 1rem',
                            borderRadius: '4px',
                            cursor: loading ? 'not-allowed' : 'pointer'
                          }}
                        >
                          Pay
                        </button>
                        <button
                          onClick={() => closeSession(session.sessionId)}
                          disabled={loading}
                          style={{
                            background: '#333',
                            color: '#fff',
                            border: 'none',
                            padding: '0.5rem 1rem',
                            borderRadius: '4px',
                            cursor: 'pointer'
                          }}
                        >
                          Close
                        </button>
                      </div>
                    )}
                    
                    {!session.isActive && session.allowance - session.spent > 0 && (
                      <button
                        onClick={() => claimRefund(session.sessionId)}
                        disabled={loading}
                        style={{
                          width: '100%',
                          marginTop: '1rem',
                          background: '#4caf50',
                          color: '#fff',
                          border: 'none',
                          padding: '0.5rem',
                          borderRadius: '4px',
                          cursor: 'pointer'
                        }}
                      >
                        Claim Refund ({(session.allowance - session.spent).toLocaleString()} sats)
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Column - Activity Feed */}
          <div>
            <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem' }}>
              <h2 style={{ marginTop: 0 }}>Activity Feed</h2>
              <p style={{ color: '#666', fontSize: '0.875rem' }}>
                Real-time x402 Handshake & Payment Events
              </p>
              
              <div style={{ marginTop: '1rem' }}>
                {activities.length === 0 ? (
                  <p style={{ color: '#444', textAlign: 'center', padding: '2rem' }}>
                    No activity yet
                  </p>
                ) : (
                  activities.map(activity => (
                    <div key={activity.id} style={{ 
                      background: '#0a0a0a', 
                      borderRadius: '8px', 
                      padding: '1rem',
                      marginBottom: '0.75rem',
                      borderLeft: activity.status === 'success' ? '3px solid #4caf50' : 
                                 activity.status === 'failed' ? '3px solid #f44336' : '3px solid #f7931a'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ 
                          background: activity.type === 'session_created' ? 'rgba(247,147,26,0.2)' :
                                     activity.type === 'payment' ? 'rgba(76,175,80,0.2)' :
                                     'rgba(33,150,243,0.2)',
                          color: activity.type === 'session_created' ? '#f7931a' :
                                 activity.type === 'payment' ? '#4caf50' :
                                 '#2196f3',
                          padding: '0.25rem 0.5rem',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 'bold'
                        }}>
                          {activity.type === 'session_created' ? 'SESSION CREATED' :
                           activity.type === 'payment' ? 'PAYMENT' :
                           activity.type === 'refund' ? 'REFUND' : 'CLOSED'}
                        </span>
                        <span style={{ 
                          color: activity.status === 'success' ? '#4caf50' : 
                                 activity.status === 'failed' ? '#f44336' : '#f7931a',
                          fontSize: '0.75rem'
                        }}>
                          {activity.status === 'success' ? '✓' : 
                           activity.status === 'failed' ? '✗' : '⏳'}
                        </span>
                      </div>
                      
                      <p style={{ margin: '0.5rem 0 0', color: '#888', fontSize: '0.875rem' }}>
                        {activity.type === 'session_created' && `Session #${activity.sessionId} created with ${activity.amount?.toLocaleString()} sats`}
                        {activity.type === 'payment' && `Sent ${activity.amount?.toLocaleString()} sats to ${activity.recipient?.slice(0, 10)}...`}
                        {activity.type === 'refund' && `Refunded ${activity.amount?.toLocaleString()} sats`}
                        {activity.type === 'closed' && `Session #${activity.sessionId} closed`}
                      </p>
                      
                      <p style={{ margin: '0.25rem 0 0', color: '#444', fontSize: '0.75rem' }}>
                        {new Date(activity.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Contract Info */}
            <div style={{ background: '#1a1a1a', borderRadius: '12px', padding: '2rem', marginTop: '2rem' }}>
              <h3 style={{ marginTop: 0 }}>Contract Info</h3>
              <div style={{ fontSize: '0.875rem', color: '#888' }}>
                <p style={{ margin: '0.5rem 0' }}>
                  <strong style={{ color: '#fff' }}>Registry:</strong><br />
                  <code style={{ background: '#0a0a0a', padding: '0.25rem 0.5rem', borderRadius: '4px' }}>
                    {CONTRACT_ADDRESS}.{CONTRACT_NAME}
                  </code>
                </p>
                <p style={{ margin: '0.5rem 0' }}>
                  <strong style={{ color: '#fff' }}>sBTC Token:</strong><br />
                  <code style={{ background: '#0a0a0a', padding: '0.25rem 0.5rem', borderRadius: '4px' }}>
                    {SBTC_TOKEN}
                  </code>
                </p>
                <p style={{ margin: '0.5rem 0' }}>
                  <strong style={{ color: '#fff' }}>Network:</strong> Stacks Testnet
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {!connected && (
        <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <div style={{ 
            background: '#1a1a1a', 
            borderRadius: '16px', 
            padding: '3rem',
            maxWidth: '500px',
            margin: '0 auto'
          }}>
            <h2 style={{ marginTop: 0 }}>Welcome to AETHER</h2>
            <p style={{ color: '#888', marginBottom: '2rem' }}>
              Connect your Leather wallet to start delegating Bitcoin to autonomous AI agents.
            </p>
            <button
              onClick={connectWallet}
              style={{
                background: '#f7931a',
                color: '#000',
                border: 'none',
                padding: '1rem 3rem',
                borderRadius: '8px',
                fontSize: '1.25rem',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Connect Wallet
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
