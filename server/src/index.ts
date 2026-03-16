import express, { Request, Response, NextFunction } from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

export interface PaymentHeader {
  price: string;
  token: string;
  chain: string;
  recipient: string;
  facilitator?: string;
}

export function encodePaymentHeader(header: PaymentHeader): string {
  return Buffer.from(JSON.stringify(header)).toString('base64');
}

export function decodePaymentHeader(encoded: string): PaymentHeader {
  return JSON.parse(Buffer.from(encoded, 'base64').toString('utf-8'));
}

export function createPaymentRequiredResponse(header: PaymentHeader): Response {
  return {
    status: 402,
    header: {
      'PAYMENT-REQUIRED': encodePaymentHeader(header)
    }
  } as any;
}

const DEFAULT_PAYMENT_HEADER: PaymentHeader = {
  price: '1000',
  token: 'sBTC',
  chain: 'stacks:2147483648',
  recipient: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM',
  facilitator: 'https://x402-relay.aibtc.dev'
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
    recipient: process.env.RECIPIENT_ADDRESS || 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM',
    facilitator: process.env.FACILITATOR_URL || 'https://x402-relay.aibtc.dev'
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

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: Date.now(),
    x402: 'enabled'
  });
});

app.listen(PORT, () => {
  console.log(`AETHER x402 Server running on port ${PORT}`);
  console.log(`Payment header format: Base64 encoded JSON`);
  console.log(`Default recipient: ${DEFAULT_PAYMENT_HEADER.recipient}`);
});

export default app;
