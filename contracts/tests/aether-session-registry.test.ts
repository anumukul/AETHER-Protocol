import { Cl } from "@stacks/transactions";
import { describe, expect, it } from "vitest";
import { initSimnet } from "@stacks/clarinet-sdk";

const simnet = await initSimnet();

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;

describe("AETHER Session Registry Tests", () => {
  it("should initialize with zero sessions", () => {
    const result = simnet.callReadOnlyFn(
      "aether-session-registry",
      "get-session-count",
      [],
      deployer
    );
    expect(result.result.type).toBe("ok");
    expect(result.result.value.value).toBe(0n);
  });

  it("should create a new session with correct parameters", () => {
    simnet.callPublicFn("sbtc-token", "mint", [Cl.uint(100000000), Cl.principal(wallet1)], deployer);
    
    const result = simnet.callPublicFn(
      "aether-session-registry",
      "create-session",
      [
        Cl.stringAscii("test-sub-org-123"),
        Cl.uint(1000000),
        Cl.uint(100)
      ],
      wallet1
    );
    expect(result.result.type).toBe("ok");
  });

  it("should allow agent to execute payment within allowance", () => {
    simnet.callPublicFn("sbtc-token", "mint", [Cl.uint(100000000), Cl.principal(wallet1)], deployer);
    
    simnet.callPublicFn(
      "aether-session-registry",
      "create-session",
      [
        Cl.stringAscii("test-agent"),
        Cl.uint(10000),
        Cl.uint(200)
      ],
      wallet1
    );

    const result = simnet.callPublicFn(
      "aether-session-registry",
      "execute-payment",
      [
        Cl.uint(1),
        Cl.principal(wallet2),
        Cl.uint(1000)
      ],
      wallet1
    );
    expect(result.result.type).toBe("ok");
  });

  it("should allow principal to close session", () => {
    simnet.callPublicFn("sbtc-token", "mint", [Cl.uint(100000000), Cl.principal(wallet1)], deployer);
    
    simnet.callPublicFn(
      "aether-session-registry",
      "create-session",
      [
        Cl.stringAscii("test-agent-3"),
        Cl.uint(5000),
        Cl.uint(100)
      ],
      wallet1
    );

    const result = simnet.callPublicFn(
      "aether-session-registry",
      "close-session",
      [Cl.uint(3)],
      wallet1
    );
    expect(result.result.type).toBe("ok");
  });

  it("should not allow non-principal to close session", () => {
    simnet.callPublicFn("sbtc-token", "mint", [Cl.uint(100000000), Cl.principal(wallet1)], deployer);
    
    simnet.callPublicFn(
      "aether-session-registry",
      "create-session",
      [
        Cl.stringAscii("test-agent-4"),
        Cl.uint(5000),
        Cl.uint(100)
      ],
      wallet1
    );

    const result = simnet.callPublicFn(
      "aether-session-registry",
      "close-session",
      [Cl.uint(4)],
      wallet2
    );
    expect(result.result.type).toBe("err");
  });

  it("should get session details correctly", () => {
    simnet.callPublicFn("sbtc-token", "mint", [Cl.uint(100000000), Cl.principal(wallet1)], deployer);
    
    simnet.callPublicFn(
      "aether-session-registry",
      "create-session",
      [
        Cl.stringAscii("test-agent-5"),
        Cl.uint(10000),
        Cl.uint(100)
      ],
      wallet1
    );

    const result = simnet.callReadOnlyFn(
      "aether-session-registry",
      "get-session",
      [Cl.uint(5)],
      deployer
    );
    expect(result.result.type).toBe("some");
  });

  it("should check session balance correctly", () => {
    simnet.callPublicFn("sbtc-token", "mint", [Cl.uint(100000000), Cl.principal(wallet1)], deployer);
    
    simnet.callPublicFn(
      "aether-session-registry",
      "create-session",
      [
        Cl.stringAscii("test-agent-6"),
        Cl.uint(10000),
        Cl.uint(100)
      ],
      wallet1
    );

    const result = simnet.callReadOnlyFn(
      "aether-session-registry",
      "get-session-balance",
      [Cl.uint(6)],
      deployer
    );
    expect(result.result.type).toBe("ok");
    expect(result.result.value.value).toBe(10000n);
  });
});
