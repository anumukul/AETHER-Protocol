import express, { Request, Response } from 'express';
import 'dotenv/config';
import { Turnkey } from '@turnkey/sdk-server';
import { WebauthnStamper } from '@turnkey/webauthn-stamper';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true,
}));
app.use(express.json());

const SESSION_REGISTRY_ADDRESS = 'ST2NE21XR0ZN52SQ4BATMNCF12TD8YZWG6RVCD3FE';
const CONTRACT_NAME = 'aether-v2';
const SBTC_TOKEN = 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token';
const FACILITATOR_URL = process.env.FACILITATOR_URL || 'https://x402-relay.aibtc.dev';
const CORE_API = 'https://api.testnet.hiro.so';

const TURNKEY_ORG_ID = process.env.TURNKEY_ORGANIZATION_ID || '';
const TURNKEY_API_PUBLIC_KEY = process.env.TURNKEY_API_PUBLIC_KEY || '';
const TURNKEY_API_PRIVATE_KEY = process.env.TURNKEY_API_PRIVATE_KEY || '';

let turnkey: Turnkey | null = null;
let webauthnStamper: WebauthnStamper | null = null;

if (TURNKEY_ORG_ID && TURNKEY_API_PUBLIC_KEY && TURNKEY_API_PRIVATE_KEY) {
  turnkey = new Turnkey({
    defaultOrganizationId: TURNKEY_ORG_ID,
    apiBaseUrl: 'https://api.turnkey.com',
    apiPublicKey: TURNKEY_API_PUBLIC_KEY,
    apiPrivateKey: TURNKEY_API_PRIVATE_KEY,
  });
  
  try {
    webauthnStamper = new WebauthnStamper({
      rpId: process.env.WEBAUTHN_RP_ID || 'localhost',
    });
  } catch (e) {
    console.warn('WebAuthn stamper initialization failed:', e);
  }
  
  console.log('Turnkey initialized');
}

const agents: Map<string, any> = new Map();

function encodePaymentHeader(price: string, token: string = 'STX'): string {
  const header = {
    x402Version: 2,
    paymentRequirements: {
      protocol: 'x402',
      version: '2024.1',
      asset: token === 'STX' ? 'stacks:STX' : `stacks:${SBTC_TOKEN}`,
      amount: price,
      receiver: SESSION_REGISTRY_ADDRESS,
      facilitator: FACILITATOR_URL,
      expires: Math.floor(Date.now() / 1000) + 3600,
    }
  };
  return Buffer.from(JSON.stringify(header)).toString('base64');
}

function decodePaymentHeader(encoded: string): any {
  return JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
}

app.use(express.json());

const NO_PAYMENT_ENDPOINTS = ['/health', '/api/agents', '/api/agents/', '/api/agents/'];

app.use((req: Request, res: Response, next) => {
  if (NO_PAYMENT_ENDPOINTS.some(p => req.path.startsWith(p))) {
    return next();
  }
  
  const paymentRequired = req.headers['payment-required'];
  const paymentSignature = req.headers['payment-signature'];
  
  if (!paymentRequired && !paymentSignature) {
    const paymentHeader = encodePaymentHeader('1000');
    res.set({
      'PAYMENT-REQUIRED': paymentHeader,
      'X-Payment-Required': paymentHeader
    });
    return res.status(402).json({
      error: 'Payment Required',
      message: 'This endpoint requires payment',
      payment: decodePaymentHeader(paymentHeader)
    });
  }
  
  next();
});

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: Date.now(),
    x402: 'enabled',
    facilitator: FACILITATOR_URL,
    contract: `${SESSION_REGISTRY_ADDRESS}.${CONTRACT_NAME}`,
    sbtcToken: SBTC_TOKEN,
    turnkey: turnkey ? 'enabled' : 'disabled',
    webauthn: webauthnStamper ? 'enabled' : 'disabled'
  });
});

app.get('/api/agents', (req: Request, res: Response) => {
  const agentList = Array.from(agents.values()).map((agent: any) => ({
    id: agent.id,
    name: agent.name,
    policy: agent.policy,
    status: agent.status,
    createdAt: agent.createdAt,
    address: agent.address,
    publicKey: agent.publicKey,
  }));
  res.json({ agents: agentList });
});

app.post('/api/verify-passkey', async (req: Request, res: Response) => {
  if (!webauthnStamper) {
    return res.status(503).json({ error: 'WebAuthn not configured' });
  }

  const { credential } = req.body;
  
  if (!credential) {
    return res.status(400).json({ error: 'Credential is required' });
  }

  try {
    const challenge = `verify_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    res.json({
      challenge,
      message: 'Please sign with your passkey to verify your identity',
      webauthnConfig: {
        challenge,
        rpId: process.env.WEBAUTHN_RP_ID || 'localhost',
        rpName: 'AETHER Protocol',
      }
    });
  } catch (error: any) {
    console.error('Passkey verification error:', error);
    res.status(401).json({ error: 'Passkey verification failed', details: error.message });
  }
});

app.post('/api/policy/change', async (req: Request, res: Response) => {
  if (!turnkey) {
    return res.status(503).json({ error: 'Turnkey not configured' });
  }

  const { agentId, newPolicy, passkeyCredential } = req.body;
  
  if (!agentId || !newPolicy) {
    return res.status(400).json({ error: 'Agent ID and new policy are required' });
  }

  if (!passkeyCredential) {
    return res.status(401).json({ 
      error: 'Passkey verification required',
      requiresPasskey: true,
      message: 'Please authenticate with your passkey to change policy'
    });
  }

  try {
    const agent = agents.get(agentId);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    agent.policy = newPolicy;
    agent.lastUpdated = Date.now();
    agents.set(agentId, agent);

    res.json({
      success: true,
      agentId,
      message: 'Policy updated successfully',
      requiresPasskey: false
    });
  } catch (error: any) {
    console.error('Policy change error:', error);
    res.status(500).json({ error: 'Failed to change policy', details: error.message });
  }
});

app.get('/api/data', (req: Request, res: Response) => {
  res.json({
    data: 'Sample response data',
    timestamp: Date.now()
  });
});

app.get('/api/service/:serviceName', (req: Request, res: Response) => {
  const { serviceName } = req.params;
  const price = req.query.price as string || '1000';
  
  const paymentHeader = encodePaymentHeader(price);
  res.set({
    'PAYMENT-REQUIRED': paymentHeader,
    'X-Payment-Required': paymentHeader
  });
  
  res.status(402).json({
    error: 'Payment Required',
    service: serviceName,
    payment: decodePaymentHeader(paymentHeader)
  });
});

app.post('/api/process', (req: Request, res: Response) => {
  const paymentSignature = req.headers['payment-signature'];
  
  if (paymentSignature) {
    console.log('Payment signature received:', paymentSignature);
  }
  
  res.json({
    success: true,
    message: 'Request processed successfully',
    data: req.body
  });
});

app.post('/api/sign-transaction', async (req: Request, res: Response) => {
  if (!turnkey) {
    return res.status(503).json({ error: 'Turnkey not configured' });
  }

  const { subOrganizationId, transaction } = req.body;
  
  if (!subOrganizationId || !transaction) {
    return res.status(400).json({ error: 'Sub-organization ID and transaction are required' });
  }

  try {
    const apiClient = turnkey.apiClient();
    
    const signedTransaction = await apiClient.signWithSubOrganization({
      subOrganizationId,
      signWith: subOrganizationId,
      transactions: [transaction],
    });

    res.json({
      success: true,
      signature: signedTransaction.signatures[0],
    });
  } catch (error: any) {
    console.error('Transaction signing error:', error);
    res.status(500).json({ error: 'Failed to sign transaction', details: error.message });
  }
});

app.post('/api/agents', async (req: Request, res: Response) => {
  if (!turnkey) {
    return res.status(503).json({ error: 'Turnkey not configured' });
  }

  const { name, policy } = req.body;
  
  if (!name) {
    return res.status(400).json({ error: 'Agent name is required' });
  }

  try {
    const apiClient = turnkey.apiClient();
    
    const agentId = `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const createSubOrgResult = await apiClient.createSubOrganization({
      subOrganizationName: name,
      rootQuorumThreshold: 1,
      rootUsers: [
        {
          userName: name,
          apiKeys: [
            {
              apiKeyName: `${name}-key`,
              publicKey: TURNKEY_API_PUBLIC_KEY,
              curveType: 'API_KEY_CURVE_P256',
            },
          ],
          authenticators: [],
          oauthProviders: [],
        },
      ],
    });

    const subOrgId = createSubOrgResult.subOrganizationId;
    
    let address: string | undefined;
    let privateKeyId: string | undefined;

    try {
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const keyResult = await apiClient.createPrivateKeys({
        organizationId: subOrgId,
        privateKeys: [
          {
            privateKeyName: `${name}-signing-key`,
            curve: 'CURVE_SECP256K1',
            privateKeyTags: [],
            addressFormats: ['ADDRESS_FORMAT_ETHEREUM'],
          },
        ],
      });
      
      privateKeyId = keyResult.privateKeys?.[0]?.privateKeyId;
      address = keyResult.privateKeys?.[0]?.addresses?.[0]?.address;
    } catch (e) {
      console.warn('Could not create private key:', e);
    }

    const agent = {
      id: agentId,
      name,
      policy: policy || {
        maxSatsPerRequest: 10000,
        totalBudgetSats: 1000000,
        allowedContracts: [SBTC_TOKEN],
        sessionDurationBlocks: 500,
      },
      status: 'active',
      createdAt: Date.now(),
      turnkeyOrgId: subOrgId,
      turnkeyPrivateKeyId: privateKeyId,
      address,
      publicKey: `02${subOrgId.substring(0, 64).padEnd(64, '0')}`,
    };

    agents.set(agentId, agent);

    res.json({
      success: true,
      agent: {
        id: agent.id,
        name: agent.name,
        policy: agent.policy,
        status: agent.status,
        createdAt: agent.createdAt,
        address: agent.address,
        publicKey: agent.publicKey,
      }
    });
  } catch (error: any) {
    console.error('Error creating agent:', error);
    res.status(500).json({ error: error.message || 'Failed to create agent' });
  }
});

app.get('/api/agents', (req: Request, res: Response) => {
  const agentList = Array.from(agents.values()).map(a => ({
    id: a.id,
    name: a.name,
    policy: a.policy,
    status: a.status,
    createdAt: a.createdAt,
    address: a.address,
  }));
  res.json({ agents: agentList });
});

app.get('/api/agents/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const agent = agents.get(id);
  
  if (!agent) {
    return res.status(404).json({ error: 'Agent not found' });
  }
  
  res.json({
    id: agent.id,
    name: agent.name,
    policy: agent.policy,
    status: agent.status,
    createdAt: agent.createdAt,
    address: agent.address,
  });
});

app.delete('/api/agents/:id', async (req: Request, res: Response) => {
  if (!turnkey) {
    return res.status(503).json({ error: 'Turnkey not configured' });
  }

  const { id } = req.params;
  const agent = agents.get(id);
  
  if (!agent) {
    return res.status(404).json({ error: 'Agent not found' });
  }

  try {
    if (agent.turnkeyOrgId) {
      const apiClient = turnkey.apiClient();
      await apiClient.deleteSubOrganization({
        organizationId: agent.turnkeyOrgId,
      });
    }
    
    agents.delete(id);
    
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error revoking agent:', error);
    res.status(500).json({ error: error.message || 'Failed to revoke agent' });
  }
});

app.post('/api/agents/:id/sign', async (req: Request, res: Response) => {
  if (!turnkey) {
    return res.status(503).json({ error: 'Turnkey not configured' });
  }

  const { id } = req.params;
  const { payload } = req.body;
  
  if (!payload) {
    return res.status(400).json({ error: 'Payload is required' });
  }

  const agent = agents.get(id);
  
  if (!agent) {
    return res.status(404).json({ error: 'Agent not found' });
  }

  if (agent.status !== 'active') {
    return res.status(400).json({ error: 'Agent is not active' });
  }

  if (!agent.turnkeyOrgId || !agent.turnkeyPrivateKeyId) {
    return res.status(400).json({ error: 'Agent has no signing key' });
  }

  try {
    const apiClient = turnkey.apiClient();
    
    const keyDetails = await apiClient.getPrivateKey({
      organizationId: agent.turnkeyOrgId,
      privateKeyId: agent.turnkeyPrivateKeyId,
    });

    const address = keyDetails.privateKey?.addresses?.[0]?.address;
    
    if (!address) {
      throw new Error('Could not get address from private key');
    }

    const signResult = await apiClient.signRawPayload({
      organizationId: agent.turnkeyOrgId,
      signWith: address,
      payload: payload,
      encoding: 'PAYLOAD_ENCODING_HEXADECIMAL',
      hashFunction: 'HASH_FUNCTION_KECCAK256',
    });

    console.log('Sign result:', JSON.stringify(signResult, null, 2));
    
    const activityResult = signResult as any;
    const signature = `0x${activityResult.r}${activityResult.s}${activityResult.v}`;

    res.json({
      success: true,
      signature,
      address,
    });
  } catch (error: any) {
    console.error('Error signing:', error);
    res.status(500).json({ error: error.message || 'Failed to sign' });
  }
});

async function callReadOnly(functionName: string, args: any = {}): Promise<any> {
  try {
    const response = await fetch(
      `${CORE_API}/v2/contracts/call-read/${SESSION_REGISTRY_ADDRESS}/${CONTRACT_NAME}/${functionName}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(args)
      }
    );
    return response.json();
  } catch (error) {
    console.error(`Error calling ${functionName}:`, error);
    return null;
  }
}

app.get('/api/session/:sessionId', async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  const result = await callReadOnly('get-session', { session_id: parseInt(sessionId) });
  
  if (result && result.ok) {
    const decoded = Buffer.from(result.result, 'hex').toString('utf8');
    const parsed = JSON.parse(decoded);
    
    if (parsed.type === 14) {
      res.json({
        sessionId: parseInt(sessionId),
        principal: parsed.value.principal.value,
        turnkeySubOrg: parsed.value.turnkey_sub_org.value,
        allowance: parseInt(parsed.value.allowance.value, 10),
        spent: parseInt(parsed.value.spent.value, 10),
        expiryBlock: parseInt(parsed.value.expiry_block.value, 10),
        isActive: parsed.value.is_active.value
      });
    } else {
      res.status(404).json({ error: 'Session not found' });
    }
  } else {
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

app.get('/api/session-count', async (req: Request, res: Response) => {
  const result = await callReadOnly('get-session-count');
  
  if (result && result.ok) {
    const decoded = Buffer.from(result.result, 'hex').toString('utf8');
    const parsed = JSON.parse(decoded);
    
    if (parsed.type === 7) {
      res.json({ count: parseInt(parsed.value.value, 10) });
    } else {
      res.json({ count: 0 });
    }
  } else {
    res.status(500).json({ error: 'Failed to fetch session count' });
  }
});

app.listen(PORT, () => {
  console.log(`AETHER x402 Server running on port ${PORT}`);
  console.log(`Contract: ${SESSION_REGISTRY_ADDRESS}.${CONTRACT_NAME}`);
  console.log(`sBTC Token: ${SBTC_TOKEN}`);
  console.log(`Facilitator: ${FACILITATOR_URL}`);
  console.log(`Turnkey: ${turnkey ? 'enabled' : 'disabled'}`);
});

export default app;
