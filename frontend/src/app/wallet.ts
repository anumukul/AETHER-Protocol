import { openContractCall } from '@stacks/connect';
import { StacksTestnet } from '@stacks/network';
import { AnchorMode, Cl, PostConditionMode } from '@stacks/transactions';

export const userSession = { isUserSignedIn: () => false, loadUserData: () => ({}), signUserOut: () => {} };

export const CONTRACT_ADDRESS = 'ST2NE21XR0ZN52SQ4BATMNCF12TD8YZWG6RVCD3FE';
export const CONTRACT_NAME = 'aether-v2';
export const SBTC_TOKEN = 'ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token';
export const USDCX_TOKEN = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.usdcx';

const SERVER_URL = 'http://localhost:3000';

export const network = new StacksTestnet({ url: 'https://api.testnet.hiro.so' });

export interface Policy {
  maxSatsPerRequest: number;
  totalBudgetSats: number;
  allowedContracts: string[];
  sessionDurationBlocks: number;
}

export interface Agent {
  id: string;
  name: string;
  policy: Policy;
  status: 'active' | 'revoked';
  createdAt: number;
  address?: string;
  publicKey?: string;
}

declare global {
  interface Window {
    LeatherProvider?: {
      request: (method: string, params?: any) => Promise<any>;
    };
  }
}

export async function connectWallet(): Promise<void> {
  if (typeof window !== 'undefined' && window.LeatherProvider) {
    try {
      const result = await window.LeatherProvider.request('getAddresses');
      if (result && result.addresses && result.addresses.length > 0) {
        const addr = result.addresses.find((a: any) => a.type === 'p2wpkh');
        const address = addr?.address || result.addresses[0]?.address;
        const pubKey = result.addresses[0]?.publicKey || '';
        localStorage.setItem('walletAddress', address);
        localStorage.setItem('walletPubKey', pubKey);
        window.location.reload();
        return;
      }
    } catch (e) {
      console.warn('Leather RPC failed:', e);
    }
  }
  alert('Please install Leather wallet');
}

export function disconnectWallet() {
  localStorage.removeItem('walletAddress');
  localStorage.removeItem('walletPubKey');
  window.location.reload();
}

export function isWalletConnected(): boolean {
  if (typeof window !== 'undefined') {
    return !!localStorage.getItem('walletAddress') || !!window.LeatherProvider;
  }
  return false;
}

export function getUserAddress(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('walletAddress');
  }
  return null;
}

export async function getAgents(): Promise<Agent[]> {
  try {
    const res = await fetch(`${SERVER_URL}/api/agents`);
    const data = await res.json();
    return data.agents || [];
  } catch (e) {
    console.error('Failed to fetch agents:', e);
    return [];
  }
}

export async function createAgent(name: string, policy: Policy): Promise<Agent> {
  const res = await fetch(`${SERVER_URL}/api/agents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, policy }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create agent');
  return data.agent;
}

export async function revokeAgent(agentId: string): Promise<boolean> {
  try {
    await fetch(`${SERVER_URL}/api/agents/${agentId}`, { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

export async function validateAgentPolicy(agentId: string, amount: number): Promise<boolean> {
  return true;
}

export async function registerPermission(
  publicKey: string,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'register-permission',
    functionArgs: [Cl.stringAscii(publicKey)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function depositSbtc(
  amount: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'deposit-sbtc',
    functionArgs: [Cl.uint(amount)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function depositUsdcx(
  amount: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'deposit-usdcx',
    functionArgs: [Cl.uint(amount)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function createSessionSbtc(
  subOrgId: string,
  publicKey: string,
  allowance: number,
  duration: number,
  recipient: string,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'create-session-sbtc',
    functionArgs: [
      Cl.stringAscii(subOrgId),
      Cl.stringAscii(publicKey),
      Cl.uint(allowance),
      Cl.uint(duration),
      Cl.principal(recipient),
    ],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function createSessionUsdcx(
  subOrgId: string,
  publicKey: string,
  allowance: number,
  duration: number,
  recipient: string,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'create-session-usdcx',
    functionArgs: [
      Cl.stringAscii(subOrgId),
      Cl.stringAscii(publicKey),
      Cl.uint(allowance),
      Cl.uint(duration),
      Cl.principal(recipient),
    ],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function executePaymentSbtc(
  sessionId: number,
  amount: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'execute-payment-sbtc',
    functionArgs: [Cl.uint(sessionId), Cl.uint(amount)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function executePaymentUsdcx(
  sessionId: number,
  amount: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'execute-payment-usdcx',
    functionArgs: [Cl.uint(sessionId), Cl.uint(amount)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function claimRefundSbtc(
  sessionId: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'claim-refund-sbtc',
    functionArgs: [Cl.uint(sessionId)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function claimRefundUsdcx(
  sessionId: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'claim-refund-usdcx',
    functionArgs: [Cl.uint(sessionId)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function closeSessionSbtc(
  sessionId: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'close-session-sbtc',
    functionArgs: [Cl.uint(sessionId)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}

export async function closeSessionUsdcx(
  sessionId: number,
  onFinish: (txId: string) => void,
  onCancel: () => void
) {
  await openContractCall({
    contractAddress: CONTRACT_ADDRESS,
    contractName: CONTRACT_NAME,
    functionName: 'close-session-usdcx',
    functionArgs: [Cl.uint(sessionId)],
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Deny,
    onFinish: (data: any) => onFinish(data.txId),
    onCancel,
  });
}
