import express, { Request, Response, NextFunction } from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

const SESSION_REGISTRY_ADDRESS = 'ST2EVSFTY19K398SQB0GSNHNJFHQXJ4RFWFGMF5TR';
const SESSION_REGISTRY_NAME = 'aether-session-registry';
const SBTC_TOKEN_ADDRESS = 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token';
const FACILITATOR_URL = process.env.FACILITATOR_URL || 'https://x402-relay.aibtc.dev';
const CORE_API_URL = 'https://api.testnet.hiro.so';

export interface PaymentHeader {
  price: string;
  token: string;
  chain: string;
  recipient: string;
  facilitator?: string;
  sessionId?: number;
}

export function encodePaymentHeader(header: PaymentHeader): string {
  return Buffer.from(JSON.stringify(header)).toString('base64');
}

export function decodePaymentHeader(encoded: string): PaymentHeader {
  return JSON.parse(Buffer.from(encoded, 'base64').toString('utf-8'));
}

const DEFAULT_PAYMENT_HEADER: PaymentHeader = {
  price: '1000',
  token: 'sBTC',
  chain: 'stacks:2147483648',
  recipient: SESSION_REGISTRY_ADDRESS,
  facilitator: FACILITATOR_URL
};

app.use(express.json());

app.use((req: Request, res: Response, next: NextFunction) => {
  const paymentHeader = req.headers['payment-signature'];
  
  if (!paymentHeader) {
    res.set({
      'PAYMENT-REQUIRED': encodePaymentHeader(DEFAULT_PAYMENT_HEADER)
    });
    return res.status(402).json({
      error: 'Payment Required',
      message: 'This endpoint requires payment in sBTC',
      paymentHeader: DEFAULT_PAYMENT_HEADER
    });
  }
  
  next();
});

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: Date.now(),
    x402: 'enabled',
    contract: SESSION_REGISTRY_NAME,
    address: SESSION_REGISTRY_ADDRESS
  });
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
  
  const paymentHeader: PaymentHeader = {
    price,
    token: 'sBTC',
    chain: 'stacks:2147483648',
    recipient: SESSION_REGISTRY_ADDRESS,
    facilitator: FACILITATOR_URL
  };
  
  res.set({
    'PAYMENT-REQUIRED': encodePaymentHeader(paymentHeader)
  });
  res.status(402).json({
    error: 'Payment Required',
    service: serviceName,
    paymentHeader
  });
});

app.post('/api/process', (req: Request, res: Response) => {
  const paymentSignature = req.headers['payment-signature'];
  
  if (!paymentSignature) {
    res.set({
      'PAYMENT-REQUIRED': encodePaymentHeader(DEFAULT_PAYMENT_HEADER)
    });
    return res.status(402).json({
      error: 'Payment Required',
      message: 'Payment signature header is required'
    });
  }
  
  console.log('Payment signature received:', paymentSignature);
  
  res.json({
    success: true,
    message: 'Request processed successfully',
    data: req.body
  });
});

app.get('/api/session/:sessionId', async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  
  try {
    const response = await fetch(
      `${CORE_API_URL}/v2/contracts/call-read/${SESSION_REGISTRY_ADDRESS}/${SESSION_REGISTRY_NAME}/get-session`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: parseInt(sessionId) })
      }
    );
    
    const data = await response.json() as any;
    
    if (data.ok && data.result) {
      const decoded = Buffer.from(data.result, 'hex').toString('utf8');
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
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/session-count', async (req: Request, res: Response) => {
  try {
    const response = await fetch(
      `${CORE_API_URL}/v2/contracts/call-read/${SESSION_REGISTRY_ADDRESS}/${SESSION_REGISTRY_NAME}/get-session-count`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      }
    );
    
    const data = await response.json() as any;
    
    if (data.ok && data.result) {
      const decoded = Buffer.from(data.result, 'hex').toString('utf8');
      const parsed = JSON.parse(decoded);
      
      if (parsed.type === 7) {
        res.json({ count: parseInt(parsed.value.value, 10) });
      } else {
        res.json({ count: 0 });
      }
    } else {
      res.status(500).json({ error: 'Failed to fetch session count' });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`AETHER x402 Server running on port ${PORT}`);
  console.log(`Contract: ${SESSION_REGISTRY_ADDRESS}.${SESSION_REGISTRY_NAME}`);
  console.log(`sBTC Token: ${SBTC_TOKEN_ADDRESS}`);
  console.log(`Facilitator: ${FACILITATOR_URL}`);
});

export default app;
