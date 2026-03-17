import axios, { AxiosInstance } from "axios";

export interface Session {
  sessionId: number;
  principal: string;
  turnkeySubOrg: string;
  allowance: number;
  spent: number;
  expiryBlock: number;
  isActive: boolean;
}

export interface PaymentHeader {
  price: string;
  token: string;
  chain: string;
  recipient: string;
  facilitator?: string;
  sessionId?: number;
}

export interface AetherConfig {
  network: "testnet" | "mainnet";
  sessionRegistryAddress: string;
  sessionRegistryName?: string;
  sbtcTokenAddress?: string;
  turnkeySubOrgId: string;
  serverUrl?: string;
}

const DEFAULT_CONFIG = {
  testnet: {
    sessionRegistryAddress: "ST2EVSFTY19K398SQB0GSNHNJFHQXJ4RFWFGMF5TR",
    sessionRegistryName: "aether-session-registry",
    sbtcTokenAddress: "ST1F7QA2MDF17S807EPA36TSS8AMEFY4KA9TVGWXT.sbtc-token",
    serverUrl: "http://localhost:3000",
    coreApiUrl: "https://api.testnet.hiro.so",
  },
  mainnet: {
    sessionRegistryAddress: "",
    sessionRegistryName: "aether-session-registry",
    sbtcTokenAddress: "",
    serverUrl: "http://localhost:3000",
    coreApiUrl: "https://api.mainnet.hiro.so",
  },
};

export class AetherClient {
  private config: AetherConfig;
  private httpClient: AxiosInstance;
  private coreApiUrl: string;
  private sessionRegistry: string;
  private sbtcToken: string;

  constructor(config: AetherConfig) {
    this.config = config;
    
    const defaults = DEFAULT_CONFIG[config.network] || DEFAULT_CONFIG.testnet;
    
    this.sessionRegistry = `${config.sessionRegistryAddress || defaults.sessionRegistryAddress}.${config.sessionRegistryName || defaults.sessionRegistryName}`;
    this.sbtcToken = config.sbtcTokenAddress || defaults.sbtcTokenAddress;
    this.coreApiUrl = defaults.coreApiUrl;

    this.httpClient = axios.create({
      baseURL: config.serverUrl || defaults.serverUrl,
    });
  }

  async createSession(
    allowance: number,
    duration: number,
    privateKey: string
  ): Promise<number> {
    const response = await axios.post(`${this.coreApiUrl}/v2/transactions`, {
      contractAddress: this.config.sessionRegistryAddress,
      contractName: this.config.sessionRegistryName || "aether-session-registry",
      functionName: "create-session",
      functionArgs: [
        { type: "string", value: this.config.turnkeySubOrgId },
        { type: "uint", value: allowance.toString() },
        { type: "uint", value: duration.toString() },
      ],
      senderKey: privateKey,
      network: this.config.network,
      anchorMode: "any",
    });
    
    console.log("Session created, txid:", response.data.txid);
    return this.getSessionCount();
  }

  async getSessionCount(): Promise<number> {
    try {
      const response = await axios.post(
        `${this.coreApiUrl}/v2/contracts/call-read/${this.config.sessionRegistryAddress}/${this.config.sessionRegistryName || "aether-session-registry"}/get-session-count`,
        {}
      );
      
      const data = response.data;
      if (data.ok && data.result) {
        const result = Buffer.from(data.result, "hex").toString("utf8");
        const parsed = JSON.parse(result);
        if (parsed.value && parsed.value.value) {
          return parseInt(parsed.value.value, 10);
        }
      }
    } catch (error) {
      console.error("Error getting session count:", error);
    }
    return 0;
  }

  async getSession(sessionId: number): Promise<Session | null> {
    try {
      const response = await axios.post(
        `${this.coreApiUrl}/v2/contracts/call-read/${this.config.sessionRegistryAddress}/${this.config.sessionRegistryName || "aether-session-registry"}/get-session`,
        { session_id: sessionId }
      );
      
      const data = response.data;
      if (data.ok && data.result) {
        const result = Buffer.from(data.result, "hex").toString("utf8");
        const parsed = JSON.parse(result);
        
        if (parsed.type === 14) { // OptionalSome
          return {
            sessionId,
            principal: parsed.value.principal.value,
            turnkeySubOrg: parsed.value.turnkey_sub_org.value,
            allowance: parseInt(parsed.value.allowance.value, 10),
            spent: parseInt(parsed.value.spent.value, 10),
            expiryBlock: parseInt(parsed.value.expiry_block.value, 10),
            isActive: parsed.value.is_active.value,
          };
        }
      }
    } catch (error) {
      console.error("Error getting session:", error);
    }
    return null;
  }

  async getSessionBalance(sessionId: number): Promise<number> {
    try {
      const response = await axios.post(
        `${this.coreApiUrl}/v2/contracts/call-read/${this.config.sessionRegistryAddress}/${this.config.sessionRegistryName || "aether-session-registry"}/get-session-balance`,
        { session_id: sessionId }
      );
      
      const data = response.data;
      if (data.ok && data.result) {
        const result = Buffer.from(data.result, "hex").toString("utf8");
        const parsed = JSON.parse(result);
        
        if (parsed.type === 7) { // ResponseOk
          return parseInt(parsed.value.value, 10);
        }
      }
    } catch (error) {
      console.error("Error getting session balance:", error);
    }
    return 0;
  }

  async isSessionActive(sessionId: number): Promise<boolean> {
    try {
      const response = await axios.post(
        `${this.coreApiUrl}/v2/contracts/call-read/${this.config.sessionRegistryAddress}/${this.config.sessionRegistryName || "aether-session-registry"}/is-session-active`,
        { session_id: sessionId }
      );
      
      const data = response.data;
      if (data.ok && data.result) {
        const result = Buffer.from(data.result, "hex").toString("utf8");
        const parsed = JSON.parse(result);
        
        if (parsed.type === 7) { // ResponseOk
          return parsed.value.value;
        }
      }
    } catch (error) {
      console.error("Error checking session active:", error);
    }
    return false;
  }

  decodePaymentHeader(encoded: string): PaymentHeader {
    return JSON.parse(Buffer.from(encoded, "base64").toString("utf-8"));
  }

  getContractAddress(): string {
    return this.config.sessionRegistryAddress;
  }

  getSbtcTokenAddress(): string {
    return this.sbtcToken;
  }
}

export class PaymentRequiredError extends Error {
  header: PaymentHeader;

  constructor(header: PaymentHeader) {
    super("Payment Required");
    this.name = "PaymentRequiredError";
    this.header = header;
  }
}

export function createAetherClient(config: Partial<AetherConfig> & { network: AetherConfig['network'] }): AetherClient {
  return new AetherClient({
    network: config.network,
    sessionRegistryAddress: config.sessionRegistryAddress || DEFAULT_CONFIG[config.network].sessionRegistryAddress,
    sessionRegistryName: config.sessionRegistryName || DEFAULT_CONFIG[config.network].sessionRegistryName,
    sbtcTokenAddress: config.sbtcTokenAddress || DEFAULT_CONFIG[config.network].sbtcTokenAddress,
    turnkeySubOrgId: config.turnkeySubOrgId || "default",
    serverUrl: config.serverUrl,
  });
}
