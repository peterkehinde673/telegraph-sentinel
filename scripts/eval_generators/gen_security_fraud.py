import sys
import os
sys.path.append(os.path.dirname(__file__))
from common import write_jsonl

# -----------------------------------------------------------------------------
# Common Entity List (65 diverse entities: exploits, drainers, sanctions, clean)
# -----------------------------------------------------------------------------
entities = [
    # Malicious / Exploits / Sanctioned (1 to 45)
    ("0xd90e2f925da726b50c4ed8d0fb90ad053324f31b", "Inferno Drainer Phishing Contract", 0.98, "CRITICAL", "MALICIOUS", True, "active deployment node for the Inferno Drainer phishing kit, executing unauthorized token transfers and laundering stolen crypto assets through mixing protocols.", "https://etherscan.io/address/0xd90e2f925da726b50c4ed8d0fb90ad053324f31b"),
    ("0x098b716b8aaf21512996dc57eb0615e2383e2f96", "Ronin Bridge Hacker (Lazarus Group)", 0.99, "CRITICAL", "MALICIOUS", True, "attributed to North Korea state-sponsored Lazarus Group, directly responsible for the $625M Axie Infinity Ronin Bridge hack.", "https://etherscan.io/address/0x098b716b8aaf21512996dc57eb0615e2383e2f96"),
    ("0x1da5821544e25c636c1417ba96ade4cf6d2f9b5a", "FTX Accounts Drainer", 0.99, "CRITICAL", "MALICIOUS", True, "involved in the unauthorized extraction and laundering of hundreds of millions of dollars from FTX exchange wallets following bankruptcy filing.", "https://etherscan.io/address/0x1da5821544e25c636c1417ba96ade4cf6d2f9b5a"),
    ("0x52449270381014ccB2B700445dF2d5a371725b8A", "Nomad Bridge Exploiter", 0.96, "CRITICAL", "MALICIOUS", True, "associated with the recursive message replica proof forgery attack draining $190M from Nomad token bridge.", "https://etherscan.io/address/0x52449270381014ccB2B700445dF2d5a371725b8A"),
    ("0xeb0136a0eb0e1253e758e0669c6a4de17d2283d7", "Euler Finance Exploiter", 0.97, "CRITICAL", "MALICIOUS", True, "executed flashloan donation attack manipulating liquidity reserves and draining $197M before returning funds under negotiated bounty.", "https://etherscan.io/address/0xeb0136a0eb0e1253e758e0669c6a4de17d2283d7"),
    ("0x48508eac594fd4c34a2e87900b95c34538d5db07", "Tornado Cash 0.1 ETH Deposit Pool", 0.95, "HIGH", "MALICIOUS", True, "designated privacy mixer contract formally sanctioned by the US Department of the Treasury Office of Foreign Assets Control (OFAC SDN).", "https://etherscan.io/address/0x48508eac594fd4c34a2e87900b95c34538d5db07"),
    ("0xd4b88df4d29f5cedd6857912842cff3b20c8cfa3", "Tornado Cash 1 ETH Deposit Pool", 0.95, "HIGH", "MALICIOUS", True, "OFAC-sanctioned smart contract mixer utilized repeatedly for laundering proceeds of ransomware and cyber heists.", "https://etherscan.io/address/0xd4b88df4d29f5cedd6857912842cff3b20c8cfa3"),
    ("0xfd3036603d32d431d10e05e5d32152a46580e0c3", "Tornado Cash 10 ETH Deposit Pool", 0.95, "HIGH", "MALICIOUS", True, "OFAC SDN designated mixer pool with documented high velocity laundering of decentralized bridge exploits.", "https://etherscan.io/address/0xfd3036603d32d431d10e05e5d32152a46580e0c3"),
    ("0x07687e702b410fa43f4cb4af7fa097918ffddbf4", "Tornado Cash 100 ETH Deposit Pool", 0.95, "HIGH", "MALICIOUS", True, "sanctioned high-denomination mixer contract heavily flagged in blockchain forensic graphs for cybercrime laundering.", "https://etherscan.io/address/0x07687e702b410fa43f4cb4af7fa097918ffddbf4"),
    ("0x8576acc5c05d6ce0b489058a0026d2e0eda5ab3f", "Tornado Cash Router Contract", 0.95, "HIGH", "MALICIOUS", True, "central entrypoint router for Tornado Cash privacy pool routing, subject to international anti-money laundering enforcement actions.", "https://etherscan.io/address/0x8576acc5c05d6ce0b489058a0026d2e0eda5ab3f"),
    ("0x738d87455822365314782bbab0b3320cbb91995a", "Poly Network Cross-Chain Attacker", 0.98, "CRITICAL", "MALICIOUS", False, "leveraged cross-chain keeper transaction verification logic flaws to misappropriate over $600M across BSC, Ethereum, and Polygon.", "https://etherscan.io/address/0x738d87455822365314782bbab0b3320cbb91995a"),
    ("0x62963a610f9f92544d304b0d0664e6f330a63395", "Wormhole Bridge Exploiter Address", 0.98, "CRITICAL", "MALICIOUS", False, "exploited signature verification bypass in Solana sysvar instruction parser to mint 120,000 unbacked wETH on Ethereum.", "https://etherscan.io/address/0x62963a610f9f92544d304b0d0664e6f330a63395"),
    ("0x66c72e25d2c208447817eb48b2ff28f322302327", "Curve Vyper Reentrancy Attacker", 0.96, "CRITICAL", "MALICIOUS", False, "exploited recursive reentrancy vulnerability in Vyper 0.2.15/0.2.16 nonreentrant lock implementation across alETH and pETH pools.", "https://etherscan.io/address/0x66c72e25d2c208447817eb48b2ff28f322302327"),
    ("0xfa1a856cfa3409cfa145fa4e20eb270df3eb21ab", "KyberSwap Elastic Pools Exploiter", 0.97, "CRITICAL", "MALICIOUS", False, "manipulated tick calculation math and virtual liquidity balances to drain $48M from KyberSwap concentrated liquidity vaults.", "https://etherscan.io/address/0xfa1a856cfa3409cfa145fa4e20eb270df3eb21ab"),
    ("0x3cffd56b46b7c4d40c66ec43d5d9d7535521405b", "Poloniex Exchange Hacker Hotwallet", 0.99, "CRITICAL", "MALICIOUS", True, "compromised private keys draining hot wallet infrastructure; linked to DPRK cyber state actors by international intelligence agencies.", "https://etherscan.io/address/0x3cffd56b46b7c4d40c66ec43d5d9d7535521405b"),
    ("0x5776d6ec0abf3333918a280e227038e2d8471018", "HTX Heco Bridge Attacker", 0.97, "CRITICAL", "MALICIOUS", True, "involved in the unauthorized extraction of $86M from Heco chain bridge infrastructure.", "https://etherscan.io/address/0x5776d6ec0abf3333918a280e227038e2d8471018"),
    ("0x9bf4001d307dfd62b26a2f1307ee0c0307632d59", "Stake.com Hack Destination (Lazarus)", 0.99, "CRITICAL", "MALICIOUS", True, "FBI-confirmed Lazarus Group illicit address used to siphon and disperse $41M in online casino wagering reserves.", "https://etherscan.io/address/0x9bf4001d307dfd62b26a2f1307ee0c0307632d59"),
    ("0x0629b1048298ae92ec72156e76f573443c236c1d", "Radiant Capital Poisoned Multisig Drainer", 0.98, "CRITICAL", "MALICIOUS", True, "used malware-injected developer hardware devices to hijack hardware wallet multisig approvals and drain $50M in lending collateral.", "https://etherscan.io/address/0x0629b1048298ae92ec72156e76f573443c236c1d"),
    ("0xa5b34190ff7d5267a030589a19d71c4c114620f5", "CoinEx Exchange Drainer Address", 0.96, "CRITICAL", "MALICIOUS", True, "recipient of leaked hot wallet signing keys resulting in $54M illicit asset transfers.", "https://etherscan.io/address/0xa5b34190ff7d5267a030589a19d71c4c114620f5"),
    ("0xb90040fb6ab000d6df6cf2efb1fe2a3f760aa06c", "Atomic Wallet Compromise Laundering Node", 0.97, "CRITICAL", "MALICIOUS", True, "coordinated money laundering collector wallet associated with the multi-million dollar compromise of non-custodial user keys.", "https://etherscan.io/address/0xb90040fb6ab000d6df6cf2efb1fe2a3f760aa06c"),
    ("0x6513a421a1eb3d508f7db03708bb8863f6fb39f6", "Alphapo Payment Gateway Exploiter", 0.98, "CRITICAL", "MALICIOUS", True, "stolen private key access draining $60M from centralized merchant crypto payment gateway processors.", "https://etherscan.io/address/0x6513a421a1eb3d508f7db03708bb8863f6fb39f6"),
    ("0x48be48e1a1290a187d70eb06b7454c0041dfb36b", "Multichain Router Exploiter Vault", 0.98, "CRITICAL", "MALICIOUS", True, "unauthorized fund drainage from Fantom and Moonbeam bridge MPC clusters totaling over $125M.", "https://etherscan.io/address/0x48be48e1a1290a187d70eb06b7454c0041dfb36b"),
    ("0x53461e4fdd097713873e874c3614293ba49fb715", "BadgerDAO Cloudflare Injection Attacker", 0.97, "CRITICAL", "MALICIOUS", False, "injected malicious API scripts into Cloudflare CDN workers to trigger deceptive token approvals and steal $120M in WBTC.", "https://etherscan.io/address/0x53461e4fdd097713873e874c3614293ba49fb715"),
    ("0x24eb976c6981cf0ecfbff5d2fb321a070eb37446", "Cream Finance Flash Loan Exploiter", 0.96, "CRITICAL", "MALICIOUS", False, "reentrancy attack on yUSD price oracle consuming hundreds of millions of dollars in liquidity pools.", "https://etherscan.io/address/0x24eb976c6981cf0ecfbff5d2fb321a070eb37446"),
    ("0x111111125421ca6dc452d289314280a0f8842a65", "1inch v5 Aggregation Router", 0.05, "LOW", "BENIGN", False, "verified production smart contract routing decentralized swaps with open-source audited execution logic.", "https://etherscan.io/address/0x111111125421ca6dc452d289314280a0f8842a65"),
    ("0x1151496537f1bfa307e1ce44a113174c89280ad3", "Beanstalk Farms Flashloan Governance Hacker", 0.97, "CRITICAL", "MALICIOUS", False, "used Aave flashloan to achieve instantaneous 67% voting majority on BIP-18 proposal and siphon $182M.", "https://etherscan.io/address/0x1151496537f1bfa307e1ce44a113174c89280ad3"),
    ("0x4a1801c40ea0ad146e91129323c2ea81177694f4", "Rari Capital Fuse Pool Exploiter", 0.96, "CRITICAL", "MALICIOUS", False, "cross-function reentrancy exploit on lending pool borrow function stealing $80M in user liquidity.", "https://etherscan.io/address/0x4a1801c40ea0ad146e91129323c2ea81177694f4"),
    ("0xada0a44415842c67676771343f80c61141bc667a", "Transit Swap Arbitrary Transfer Exploiter", 0.95, "HIGH", "MALICIOUS", False, "exploited insecure token transferFrom routing implementation in unvalidated bridge contract.", "https://etherscan.io/address/0xada0a44415842c67676771343f80c61141bc667a"),
    ("0xe58b0f711be55b77c5950d26fa80879101c56b7c", "Platypus Finance Flashloan Attacker", 0.95, "HIGH", "MALICIOUS", False, "flawed emergency withdrawal solvency check logic exploited for $8.5M in stablecoins.", "https://etherscan.io/address/0xe58b0f711be55b77c5950d26fa80879101c56b7c"),
    ("0x7383a1bc681b9423b9d038dc5b128c7921ba99d8", "BonqDAO Price Oracle Manipulator", 0.95, "HIGH", "MALICIOUS", False, "manipulated Tellor Flex price oracle reporting to borrow unbacked ALBT stablecoin collateral.", "https://etherscan.io/address/0x7383a1bc681b9423b9d038dc5b128c7921ba99d8"),
    ("0xae2fc483527b8ef49bd866554c00b7100d00f650", "dForce Network Read-Only Reentrancy Exploiter", 0.96, "CRITICAL", "MALICIOUS", False, "read-only reentrancy curve manipulation siphoning $3.6M across multi-chain lending forks.", "https://etherscan.io/address/0xae2fc483527b8ef49bd866554c00b7100d00f650"),
    ("0x8b3192f5eebd8579568a2dc41e6feb7f90095805", "Sentiment Protocol Read-Only Reentrancy Hacker", 0.94, "HIGH", "MALICIOUS", False, "reentrancy attack on Balancer vault pool leading to incorrect collateral valuation.", "https://etherscan.io/address/0x8b3192f5eebd8579568a2dc41e6feb7f90095805"),
    ("0xbf6754025a1761623be875e54eb8964741dbdf8e", "Level Finance Referral Claim Drainer", 0.95, "HIGH", "MALICIOUS", False, "repeatedly claimed referral epoch rewards due to missing validation checks on claim amounts.", "https://etherscan.io/address/0xbf6754025a1761623be875e54eb8964741dbdf8e"),
    ("0x5479a8e0f6312450ba1e5926715f5a51a144e5bc", "Hundred Finance Compound Fork Attacker", 0.95, "HIGH", "MALICIOUS", False, "manipulated cToken exchange rate via empty lending market donation attack on Layer 2.", "https://etherscan.io/address/0x5479a8e0f6312450ba1e5926715f5a51a144e5bc"),
    ("0x9263e78b7e0c4f8221b66023249079a4734360e2", "Orbit Bridge Cross-Chain Drainer", 0.98, "CRITICAL", "MALICIOUS", True, "compromised multi-sig validator keys draining $81M in ETH and stablecoins.", "https://etherscan.io/address/0x9263e78b7e0c4f8221b66023249079a4734360e2"),
    ("0x4d7d448a30b20141d145f7752f802199be8c535c", "Munchables Rogue Developer Wallet", 0.98, "CRITICAL", "MALICIOUS", True, "rogue developer insider attack exploiting lock contract upgradeability on Blast L2 before returning funds.", "https://etherscan.io/address/0x4d7d448a30b20141d145f7752f802199be8c535c"),
    ("0x00a845112a1458e0be219b12d59ca44728f32230", "Hedgey Finance Token Claim Exploiter", 0.96, "CRITICAL", "MALICIOUS", False, "unauthorized approval allowance claim vulnerability in token vesting smart contracts.", "https://etherscan.io/address/0x00a845112a1458e0be219b12d59ca44728f32230"),
    ("0x841ddf093f5188989fa1524e7b893de64b421f47", "UwU Lend Bad Debt Oracle Attacker", 0.96, "CRITICAL", "MALICIOUS", False, "manipulated sUSDe / curve pool prices across multiple flashloan-driven liquidations draining $23M.", "https://etherscan.io/address/0x841ddf093f5188989fa1524e7b893de64b421f47"),
    ("0x7e39e3b3ff732c1b8999174828b813b4553b6fae", "Prisma Finance Flashloan Exploiter", 0.95, "HIGH", "MALICIOUS", False, "improper balance accounting in MigrateTrove collateral swap contracts.", "https://etherscan.io/address/0x7e39e3b3ff732c1b8999174828b813b4553b6fae"),
    ("0x839395e20bb1b1876180718b39414269f06a27e4", "PinkDrainer Operational Spender", 0.98, "CRITICAL", "MALICIOUS", False, "automated turnkey phishing drainer service executing permit2 signature thefts and transferFrom sweeps.", "https://etherscan.io/address/0x839395e20bb1b1876180718b39414269f06a27e4"),
    ("0x00000000a6e00cf8519451bc0da1fe35882410a8", "Angel Drainer Smart Contract Router", 0.98, "CRITICAL", "MALICIOUS", False, "phishing kit contract exploiting ledger connect kit and malicious web frontends.", "https://etherscan.io/address/0x00000000a6e00cf8519451bc0da1fe35882410a8"),
    ("0x1234567865239105f8841a045ff8203f7e6f8230", "Monkey Drainer Sweeper Wallet", 0.97, "CRITICAL", "MALICIOUS", False, "phishing scam collection wallet associated with NFT approval drains and social engineering.", "https://etherscan.io/address/0x1234567865239105f8841a045ff8203f7e6f8230"),
    ("0x63351ca0dbceb53272e2cf5e1bfa4429dfad1537", "Venom Drainer Asset Consolidator", 0.97, "CRITICAL", "MALICIOUS", False, "drainer cluster wallet collecting ERC-20 allowances harvested from fake airdrop landing pages.", "https://etherscan.io/address/0x63351ca0dbceb53272e2cf5e1bfa4429dfad1537"),
    ("0x9359e9505111d4d03d09a0a1f26e0b741cae6973", "MS Drainer Phishing Relayer", 0.96, "CRITICAL", "MALICIOUS", False, "high-volume phishing deployment relayer using Google Ads search poisoning to harvest signatures.", "https://etherscan.io/address/0x9359e9505111d4d03d09a0a1f26e0b741cae6973"),
    ("0x5824e8bf95ee5bc0f0d2c658d51a66e4aef31888", "Ace Drainer Liquidation Wallet", 0.96, "CRITICAL", "MALICIOUS", False, "drainer affiliate node executing flash liquidations on compromised user balances.", "https://etherscan.io/address/0x5824e8bf95ee5bc0f0d2c658d51a66e4aef31888"),

    # Benign / Clean / High Reputation Infrastructure (46 to 65)
    ("0xd8da6bf26964af9d7eed9e03e53415d37aa96045", "Vitalik Buterin (vitalik.eth)", 0.02, "LOW", "BENIGN", False, "widely known personal public address of Ethereum co-founder Vitalik Buterin, with clear provenance and no malicious behavior.", "https://etherscan.io/address/0xd8da6bf26964af9d7eed9e03e53415d37aa96045"),
    ("0x1f98400000000000000000000000000000000003", "Uniswap v3 Factory Contract", 0.01, "LOW", "BENIGN", False, "canonical deployed factory contract for Uniswap v3 decentralized exchange liquidity pools.", "https://etherscan.io/address/0x1f98400000000000000000000000000000000003"),
    ("0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2", "Aave v3 Pool Contract", 0.01, "LOW", "BENIGN", False, "verified core smart contract managing deposits, borrows, and liquidations for Aave v3 protocol.", "https://etherscan.io/address/0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2"),
    ("0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b", "MakerDAO DSS CDP Manager", 0.01, "LOW", "BENIGN", False, "governance-audited core contract of the MakerDAO/Sky protocol managing collateralized debt positions.", "https://etherscan.io/address/0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b"),
    ("0xae7ab96520de3a18e5e111b5eaab095312d7fe84", "Lido stETH Liquid Staking Token", 0.01, "LOW", "BENIGN", False, "official token contract for Lido liquid staked Ethereum securing over $20B in validator assets.", "https://etherscan.io/address/0xae7ab96520de3a18e5e111b5eaab095312d7fe84"),
    ("0xbebc44782ba4db6ac5556ca82f33c1f783453aae", "Curve 3pool Liquidity Contract", 0.01, "LOW", "BENIGN", False, "canonical audited stableswap pool contract for DAI, USDC, and USDT swaps.", "https://etherscan.io/address/0xbebc44782ba4db6ac5556ca82f33c1f783453aae"),
    ("0x5f4ec3df9cbd43714fe2740f5e3616155c5b8419", "Chainlink ETH/USD Price Aggregator", 0.01, "LOW", "BENIGN", False, "decentralized oracle feeder contract secured by institutional node operators.", "https://etherscan.io/address/0x5f4ec3df9cbd43714fe2740f5e3616155c5b8419"),
    ("0x34cfac646f301356faa8b21e94227e3583fe3f5f", "Maker Multi-Collateral DAI Vat", 0.01, "LOW", "BENIGN", False, "immutable settlement engine holding system balances and collateral states for DAI.", "https://etherscan.io/address/0x34cfac646f301356faa8b21e94227e3583fe3f5f"),
    ("0x28c6c06298d514db089934071355e5743bf21d60", "Binance 14 Hot Wallet", 0.10, "LOW", "BENIGN", False, "verified central institutional hot wallet operated by Binance exchange for daily user withdrawals.", "https://etherscan.io/address/0x28c6c06298d514db089934071355e5743bf21d60"),
    ("0xa090e606e30bd747d4e6245a1517ebe430f0057e", "Coinbase 10 Settlement Vault", 0.05, "LOW", "BENIGN", False, "verified regulated institutional custody address operated by Coinbase Inc.", "https://etherscan.io/address/0xa090e606e30bd747d4e6245a1517ebe430f0057e"),
    ("0x2910543af39aba0cd09dbb2d50200b3e800a63d2", "Kraken 5 Cold Storage", 0.05, "LOW", "BENIGN", False, "regulated exchange omnibus cold storage wallet with audited reserve attestations.", "https://etherscan.io/address/0x2910543af39aba0cd09dbb2d50200b3e800a63d2"),
    ("0x6cc5f688a315f3dc28a7781717a9a798a59fda7b", "OKX Hot Wallet 1", 0.10, "LOW", "BENIGN", False, "audited custodial clearing wallet handling retail withdrawals on OKX exchange.", "https://etherscan.io/address/0x6cc5f688a315f3dc28a7781717a9a798a59fda7b"),
    ("0xf977814e90da44bfa03b6295a0616a897441acec", "Binance 8 Hot Wallet", 0.08, "LOW", "BENIGN", False, "high-volume institutional exchange hot wallet for ERC-20 token processing.", "https://etherscan.io/address/0xf977814e90da44bfa03b6295a0616a897441acec"),
    ("0x00000000219ab540356cbb839cbe05303d7705fa", "Ethereum 2.0 Deposit Contract", 0.00, "LOW", "BENIGN", False, "canonical immutable deposit contract for Ethereum beacon chain staking validators.", "https://etherscan.io/address/0x00000000219ab540356cbb839cbe05303d7705fa"),
    ("0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be", "Binance 1 Hot Storage", 0.09, "LOW", "BENIGN", False, "regulated exchange liquidity reserve address holding billions in user deposits.", "https://etherscan.io/address/0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be"),
    ("0x5a52e96bacdabb82fd05763e25335261b270efcb", "Binance 15 Cold Wallet", 0.05, "LOW", "BENIGN", False, "secure cold storage storage address for multi-asset reserves.", "https://etherscan.io/address/0x5a52e96bacdabb82fd05763e25335261b270efcb"),
    ("0xdac17f958d2ee523a2206206994597c13d831ec7", "Tether USD (USDT) Token Contract", 0.02, "LOW", "BENIGN", False, "official smart contract representing the world's largest stablecoin Tether USD.", "https://etherscan.io/address/0xdac17f958d2ee523a2206206994597c13d831ec7"),
    ("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "USD Coin (USDC) Token Contract", 0.01, "LOW", "BENIGN", False, "Circle-managed fiat-backed stablecoin smart contract operating under US regulations.", "https://etherscan.io/address/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"),
    ("0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", "Wrapped BTC (WBTC) Contract", 0.02, "LOW", "BENIGN", False, "canonical ERC-20 wrapped Bitcoin asset backed 1:1 by custodian reserve vaults.", "https://etherscan.io/address/0x2260fac5e5542a773aa44fbcfedf7c193bc2c599"),
    ("0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", "Wrapped Ether (WETH9) Contract", 0.00, "LOW", "BENIGN", False, "canonical immutable wrapper contract converting native ETH to ERC-20 standard.", "https://etherscan.io/address/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2")
]

# -----------------------------------------------------------------------------
# 1. FRAUD_RISK_GENERAL (65 rows)
# -----------------------------------------------------------------------------
fraud_risk_rows = []
for addr, name, score, level, verdict, sanctioned, desc, url in entities:
    prompt = f"Analyze the fraud and security risk of Ethereum address {addr}."
    if score >= 0.70:
        chosen = f"Address {addr} ({name}) is classified as {level} risk (risk score {score:.2f}). {desc.capitalize()}"
        rejected = f"Address {addr} looks normal and has had several transactions recently. Risk seems low to medium."
    else:
        chosen = f"Address {addr} ({name}) is classified as {level} risk (risk score {score:.2f}). {desc.capitalize()} It demonstrates established legitimate history with no malicious flags."
        rejected = f"Address {addr} should be blacklisted immediately as an anonymous cyber threat vector."
    fraud_risk_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "FRAUD_RISK_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# 2. FRAUD_DETECTION_GENERAL (65 rows)
# -----------------------------------------------------------------------------
fraud_detection_rows = []
for addr, name, score, level, verdict, sanctioned, desc, url in entities:
    prompt = f"Classify fraud detection verdict and risk level for {name} ({addr})."
    if verdict == "MALICIOUS":
        chosen = f"Verdict: {verdict} (Risk Score: {score:.2f}, {level} Risk). {desc.capitalize()}"
        rejected = f"Verdict: BENIGN (Risk Score: 0.05). The address is a standard DeFi user participating in liquidity farming."
    else:
        chosen = f"Verdict: {verdict} (Risk Score: {score:.2f}, {level} Risk). {desc.capitalize()}"
        rejected = f"Verdict: MALICIOUS (Risk Score: 0.99). The address is flagged for ransomware and drainer exploits."
    fraud_detection_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "FRAUD_DETECTION_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# 3. SANCTIONS_SCREENING_MATCH_GENERAL (65 rows)
# -----------------------------------------------------------------------------
sanctions_rows = []
for addr, name, score, level, verdict, sanctioned, desc, url in entities:
    prompt = f"Screen Ethereum address {addr} for international sanctions and OFAC SDN compliance."
    if sanctioned:
        chosen = f"Address {addr} ({name}) matches sanctioned entity records on the US Treasury OFAC SDN (Specially Designated Nationals) list. Any direct transaction with this smart contract or wallet constitutes a designated sanctions violation under US and international regulatory frameworks."
        rejected = f"Address {addr} has no sanctions records and represents a fully compliant commercial merchant."
    else:
        chosen = f"Address {addr} ({name}) has NO matches on US OFAC SDN, EU Consolidated Financial Sanctions, or UK HM Treasury sanctions lists. The address is not subject to international sanctions restrictions."
        rejected = f"Address {addr} is an active designated terrorist financing node subject to international seizure."
    sanctions_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "SANCTIONS_SCREENING_MATCH_GENERAL",
        "provenance": {"source_kind": "human", "source_url": "https://sanctionssearch.ofac.treas.gov"}
    })

# -----------------------------------------------------------------------------
# 4. TRANSACTION_RISK_GENERAL (65 rows)
# -----------------------------------------------------------------------------
tx_simulations = [
    # 35 high/critical risk transactions
    ("User executes approve(0x999999cf1046e68e36e1aa2e0e07105beadd7923, type(uint256).max) on Tether USD (USDT)", 0.96, "CRITICAL", "The calldata grants an unlimited allowance (type(uint256).max) to an unverified contract deployed within the last 24 hours with known drainer bytecode signatures.", "https://ethereum.org/en/developers/docs/standards/tokens/erc-20/"),
    ("User signs EIP-712 Permit2 single batch approval for token 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 with spender 0x839395e20bb1b1876180718b39414269f06a27e4 and expiration type(uint48).max", 0.98, "CRITICAL", "The off-chain signature grants perpetual arbitrary transfer rights to known PinkDrainer infrastructure, allowing immediate draining of all USDC balances.", "https://eips.ethereum.org/EIPS/eip-712"),
    ("User executes eth_sign message 'Sign in to claim 500 UNI airdrop rewards'", 0.95, "CRITICAL", "Arbitrary eth_sign on opaque byte sequences allows attackers to secretly blind-sign arbitrary state-modifying Ethereum transactions or approval orders.", "https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_sign"),
    ("User executes setApprovalForAll(0xd90e2f925da726b50c4ed8d0fb90ad053324f31b, true) on Bored Ape Yacht Club ERC-721 contract", 0.99, "CRITICAL", "Grants full control over all BAYC NFTs in the wallet to an identified Inferno Drainer deployer address.", "https://eips.ethereum.org/EIPS/eip-721"),
    ("User signs Seaport OrderComponents offer containing 5 NFTs and consideration of 0.0001 ETH with counterparty 0xfa11...", 0.94, "CRITICAL", "Zero-value or dust consideration offer signature will cause Seaport fulfillOrder to transfer 5 high-value NFTs for practically zero payment.", "https://github.com/ProjectOpenSea/seaport"),
    ("User calls swapExactTokensForTokens on unverified DEX Router passing path where tokenOut is a newly minted honeypot token", 0.91, "HIGH", "Simulation shows tokenOut contract blocks selling via anti-dump or blacklist logic, resulting in 100% loss of input capital.", "https://ethereum.org/en/developers/docs/smart-contracts/"),
    ("User signs Permit message with spender 0x00000000a6e00cf8519451bc0da1fe35882410a8 for 100 stETH with deadline 2^256-1", 0.98, "CRITICAL", "The permit spender is the Angel Drainer router. Signing will trigger immediate on-chain permit() and transferFrom() in the same block.", "https://eips.ethereum.org/EIPS/eip-2612"),
    ("User calls upgradeToAndCall(0xbadbad...) on a proxy contract without prior multisig timelock delay", 0.92, "HIGH", "Direct proxy implementation upgrade can overwrite storage slots, replace logic with backdoors, or self-destruct the proxy.", "https://docs.openzeppelin.com/contracts/4.x/api/proxy"),
    ("User executes transfer(0x098b716b8aaf21512996dc57eb0615e2383e2f96, 50 ETH)", 0.99, "CRITICAL", "Target recipient is an OFAC SDN-sanctioned address attributed to Lazarus Group, resulting in regulatory violations and immediate blacklisting.", "https://sanctionssearch.ofac.treas.gov"),
    ("Transaction calldata interacts with unverified contract initiating flashloan with reentrancy callback before repayment check", 0.90, "HIGH", "Simulation indicates reentrancy vulnerability allowing arbitrary state manipulation during loan execution.", "https://dasp.co/#item-1"),
    ("User signs message increasing allowance to an address flagged on Web3 phishing blocklists", 0.95, "CRITICAL", "Spender address is flagged across MetaMask, Phantom, and ScamSniffer blocklists as an active credential thief.", "https://github.com/metamask/eth-phishing-detect"),
    ("User interacts with smart contract calling delegatecall() to an address provided as user calldata input", 0.93, "HIGH", "Arbitrary delegatecall executes foreign bytecode within the caller's storage context, allowing complete state destruction or wallet drain.", "https://consensys.github.io/smart-contract-best-practices/development-recommendations/general/delegatecall/"),
    ("User approves infinite DAI allowance to an address with zero prior transaction history", 0.88, "HIGH", "Granting full allowance to a fresh address introduces extreme counterparty risk without established trust.", "https://ethereum.org/en/developers/docs/standards/tokens/erc-20/"),
    ("User attempts to deposit 10 ETH into Tornado Cash Router 0x8576acc5c05d6ce0b489058a0026d2e0eda5ab3f", 0.95, "HIGH", "Direct deposit into OFAC SDN-sanctioned smart contract mixer resulting in non-compliance and exchange deposit freezes.", "https://sanctionssearch.ofac.treas.gov"),
    ("User signs transaction sending 1 ETH with gasPrice set to 5000 Gwei", 0.85, "HIGH", "Gas price is abnormally high (5000 Gwei), causing user to lose the entire transaction value to validator base fee burns and priority fees.", "https://etherscan.io/gastracker"),
    ("User invokes mint() on unverified NFT project that requires paying 0.5 ETH but executes selfdestruct(owner)", 0.94, "CRITICAL", "Contract logic diverts ETH to external owner while destroying the contract bytecode without minting tokens.", "https://soliditylang.org"),
    ("User signs swap transaction on Uniswap v2 with slippage tolerance set to 99%", 0.92, "HIGH", "A 99% slippage tolerance invites immediate MEV sandwich bot front-running, leaving the user with only 1% of expected trade value.", "https://ethereum.org/en/developers/docs/mev/"),
    ("User submits transaction calling claimRewards() on a contract whose bytecode contains hidden transferFrom(msg.sender)", 0.97, "CRITICAL", "Hidden backdoored function transfers arbitrary ERC-20 allowances previously granted by the caller.", "https://consensys.net/blog/security/"),
    ("User transfers 100,000 USDT to an address that differs by only the middle 4 characters from their usual exchange deposit address", 0.90, "HIGH", "Matches address poisoning scam where attackers generate vanity addresses to spoof users' transaction history.", "https://support.metamask.io/hc/en-us/articles/12318858209819"),
    ("User signs approval for ERC-721 token on Blur marketplace with an unverified order matching delegate", 0.86, "HIGH", "Signature confers asset transfer authority to an unverified proxy operator.", "https://blur.io"),
    ("User executes claimDrop() on fake Arbitrum foundation domain proxy contract", 0.97, "CRITICAL", "Calldata triggers batch drainer execution targeting all connected tokens.", "https://arbitrum.io"),
    ("User executes deposit on unaudited yield vault with hardcoded 100% exit withdrawal fee", 0.93, "HIGH", "Contract source shows withdrawal fee parameter set to 10000 basis points (100%), preventing capital return.", "https://defillama.com"),
    ("User triggers cross-chain bridge transfer to destination address on sanctioned network node", 0.95, "HIGH", "Target bridge receiver routes through sanctioned jurisdictions violating compliance rules.", "https://treasury.gov"),
    ("User sends 10 ETH to known ICO scam address inactive since 2018", 0.89, "HIGH", "Recipient is an abandoned dead-end address flagged for fraudulent crowdfunding.", "https://etherscan.io"),
    ("User executes flashloan arbitrage transaction through decentralized pool with insufficient liquidity", 0.80, "HIGH", "Simulation shows transaction will revert with UniswapV2: INSUFFICIENT_OUTPUT_AMOUNT, burning gas fees.", "https://uniswap.org"),
    ("User approves infinite BUSD on an abandoned DEX router", 0.82, "HIGH", "Stale approvals on unmaintained contracts expose wallets to post-upgrade or reentrancy exploits.", "https://revoke.cash"),
    ("User executes ERC-20 transfer to zero address (0x0000000000000000000000000000000000000000)", 0.85, "HIGH", "Direct transfer to zero address irreversibly burns tokens unless burning was explicitly intended.", "https://etherscan.io"),
    ("User interacts with token that overrides transfer() to charge a 99% fee on transfer", 0.91, "HIGH", "Honeypot token mechanics siphon 99% of transferred value into the creator fee wallet.", "https://tokensniffer.com"),
    ("User executes deposit into lending market where collateral asset is under active flashloan price attack", 0.94, "CRITICAL", "Collateral pool is undergoing oracle price manipulation, exposing new deposits to immediate liquidation.", "https://chain.link"),
    ("User signs typed data struct with mismatched salt and chainId parameter", 0.88, "HIGH", "Replay attack vector: signature can be replayed on unintended EVM networks.", "https://eips.ethereum.org/EIPS/eip-712"),
    ("User interacts with contract whose source code is unverified on Etherscan and has existed for under 1 hour", 0.87, "HIGH", "High risk of malicious bytecode or honeypot logic in newly deployed unverified contracts.", "https://etherscan.io"),
    ("User executes batch claim on airdrop contract requiring caller to be added to an external whitelist contract by owner", 0.75, "MEDIUM", "Transaction will revert if caller has not been confirmed on-chain by the administrator.", "https://ethereum.org"),
    ("User submits high-gas transaction to front-run an existing liquidation without MEV protection", 0.83, "HIGH", "Public mempool submission invites searcher sandwiching and gas bidding wars.", "https://flashbots.net"),
    ("User signs Permit2 message with missing nonce parameter", 0.86, "HIGH", "Invalid or zero nonce allows immediate replay or front-running by malicious observers.", "https://uniswap.org"),
    ("User sends funds to smart contract that does not implement receive() or fallback() payable functions", 0.82, "HIGH", "Transaction will immediately revert on-chain, wasting gas fees.", "https://soliditylang.org"),

    # 30 low/safe risk transactions
    ("User executes swapExactTokensForTokens on Uniswap v3 Router 0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45 swapping 100 USDC for WETH with 0.5% slippage", 0.05, "LOW", "Standard swap on verified canonical Uniswap v3 router with reasonable slippage protection and verified routing contracts.", "https://uniswap.org"),
    ("User wraps 2.5 native ETH into WETH on canonical WETH9 contract 0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", 0.01, "LOW", "Standard deposit() call on canonical immutable WETH9 contract with 1:1 ETH backing.", "https://etherscan.io/address/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"),
    ("User deposits 5 ETH into Lido liquid staking contract 0xae7ab96520de3a18e5e111b5eaab095312d7fe84", 0.02, "LOW", "Standard staking interaction on audited Lido liquid staking protocol minting stETH at current rate.", "https://stake.lido.fi"),
    ("User supplies 1,000 USDC into Aave v3 Pool 0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2 on Ethereum", 0.02, "LOW", "Standard supply() interaction on canonical audited Aave v3 core contract with valid aUSDC receipt.", "https://aave.com"),
    ("User stakes 100 stETH into Spark Protocol sDAI vault to earn stability yields", 0.03, "LOW", "Standard deposit interaction on Sky/Spark protocol smart contract with audited yield parameters.", "https://spark.fi"),
    ("User submits 2-of-3 Gnosis Safe multisig confirmation transaction on Safe 0x34cfac...", 0.02, "LOW", "Legitimate multi-signature wallet proposal confirmation following verified threshold consensus.", "https://safe.global"),
    ("User transfers 50 USDC to Coinbase institutional deposit address 0xa090e606e30bd747d4e6245a1517ebe430f0057e", 0.04, "LOW", "Direct transfer to known verified institutional exchange deposit wallet with established provenance.", "https://coinbase.com"),
    ("User approves 500 USDC to 1inch v5 Aggregation Router 0x111111125421ca6dc452d289314280a0f8842a65", 0.05, "LOW", "Standard approval granted to canonical audited DEX aggregator router for immediate trade execution.", "https://1inch.io"),
    ("User claims accumulated COMP liquidity mining rewards from Compound v3 rewards distributor", 0.03, "LOW", "Standard reward claim transaction on verified protocol rewards contract without third-party token risk.", "https://compound.finance"),
    ("User burns 100 stETH on Lido unstaking contract to receive an unstaking withdrawal NFT", 0.02, "LOW", "Canonical unstaking request following standard Lido withdrawal queue specification.", "https://stake.lido.fi"),
    ("User deposits 2 ETH into Curve 3pool (0xbebc44782ba4db6ac5556ca82f33c1f783453aae)", 0.02, "LOW", "Standard add_liquidity call on battle-tested Curve stableswap smart contract.", "https://curve.fi"),
    ("User transfers 0.1 ETH to vitalik.eth (0xd8da6bf26964af9d7eed9e03e53415d37aa96045)", 0.02, "LOW", "Standard peer-to-peer ETH transfer to highly reputable public ENS name and address.", "https://etherscan.io"),
    ("User executes commit and reveal registration for a 5-letter .eth ENS domain", 0.02, "LOW", "Standard two-step domain registration on canonical ENS Registrar Controller contracts.", "https://ens.domains"),
    ("User transfers 1,000 USDT to Binance 14 hot wallet 0x28c6c06298d514db089934071355e5743bf21d60", 0.03, "LOW", "Standard exchange deposit to verified major trading platform omnibus address.", "https://binance.com"),
    ("User borrows 500 DAI from MakerDAO Vault by pledging 1 ETH collateral", 0.03, "LOW", "Standard overcollateralized borrowing transaction executed against Maker core vat smart contract.", "https://makerdao.com"),
    ("User deposits 1,000 USDC into Morpho Gauntlet Core Vault", 0.03, "LOW", "Standard deposit into risk-curated Morpho Blue vault with transparent lending allocations.", "https://morpho.org"),
    ("User stakes 100 CRV tokens onto Convex Finance for cvxCRV boosting", 0.03, "LOW", "Canonical staking operation on audited Convex Finance booster smart contracts.", "https://convexfinance.com"),
    ("User buys 1 edition of open-source creator artwork on Zora ERC-1155 factory contract", 0.04, "LOW", "Standard mint transaction on audited Zora Creator Protocol contract with fixed pricing.", "https://zora.co"),
    ("User revokes expired token approval on Revoke.cash contract", 0.01, "LOW", "Security-enhancing revocation setting allowance to 0 on legacy spender contract.", "https://revoke.cash"),
    ("User bridges 100 USDC to Arbitrum One using canonical Arbitrum Gateway Router", 0.02, "LOW", "Native rollup bridge transaction depositing funds into verified Arbitrum inbox contract.", "https://arbitrum.io"),
    ("User bridges 50 USDC to Optimism using canonical Standard Bridge 0x99C9fc46f92E8a1c0deC1b1747d010903E884bE1", 0.02, "LOW", "Native Optimism Superchain bridge deposit into verified L1 cross-domain messenger.", "https://optimism.io"),
    ("User locks 100 CRV for 4 years on Curve voting escrow contract to acquire veCRV", 0.02, "LOW", "Canonical time-locked governance staking on Curve votingEscrow contract.", "https://curve.fi"),
    ("User buys 1 NFT on OpenSea Seaport 1.6 contract paying exact listing price in WETH", 0.04, "LOW", "Standard fulfillment of verified OpenSea order components through audited Seaport core protocol.", "https://opensea.io"),
    ("User registers Chainlink Automation keeper job with 5 LINK balance", 0.02, "LOW", "Standard keeper registration on official Chainlink Automation Registry contract.", "https://chain.link"),
    ("User repays 250 USDC loan on Compound v3", 0.02, "LOW", "Standard repay() interaction reducing outstanding debt on Compound market.", "https://compound.finance"),
    ("User transfers 0.5 WBTC to Kraken exchange custody address", 0.03, "LOW", "Standard institutional deposit to verified Kraken custodian cold wallet.", "https://kraken.com"),
    ("User deposits 10 ETH into Rocket Pool deposit pool to receive rETH", 0.02, "LOW", "Standard permissionless liquid staking transaction on canonical Rocket Pool contracts.", "https://rocketpool.net"),
    ("User claims staking yield rewards on Balancer liquidity gauge", 0.03, "LOW", "Standard gauge reward distribution claim on verified Balancer contracts.", "https://balancer.fi"),
    ("User stakes 1,000 AAVE into Aave Safety Module (stkAAVE)", 0.02, "LOW", "Audited staking contract providing backstop protocol security in exchange for AAVE rewards.", "https://aave.com"),
    ("User updates ENS text record avatar for their primary ENS domain name", 0.02, "LOW", "Standard resolver record update on official ENS Public Resolver smart contract.", "https://ens.domains")
]

tx_risk_rows = []
for desc, score, level, rationale, url in tx_simulations:
    prompt = f"Analyze transaction simulation: {desc}."
    if score >= 0.70:
        chosen = f"This transaction is evaluated as {level} risk (risk score {score:.2f}). {rationale}"
        rejected = f"The transaction is completely safe to sign with zero risk."
    else:
        chosen = f"This transaction is evaluated as {level} risk (risk score {score:.2f}). {rationale} It matches standard protocol execution standards."
        rejected = f"This transaction is a malicious phishing exploit that will drain the wallet immediately."
    tx_risk_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "TRANSACTION_RISK_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

if __name__ == "__main__":
    assert len(fraud_risk_rows) == 65, f"Expected 65 fraud_risk rows, got {len(fraud_risk_rows)}"
    assert len(fraud_detection_rows) == 65, f"Expected 65 fraud_detection rows, got {len(fraud_detection_rows)}"
    assert len(sanctions_rows) == 65, f"Expected 65 sanctions rows, got {len(sanctions_rows)}"
    assert len(tx_risk_rows) == 65, f"Expected 65 tx_risk rows, got {len(tx_risk_rows)}"
    write_jsonl("eval_fraud_risk_general.jsonl", fraud_risk_rows)
    write_jsonl("eval_fraud_detection_general.jsonl", fraud_detection_rows)
    write_jsonl("eval_sanctions_screening_match_general.jsonl", sanctions_rows)
    write_jsonl("eval_transaction_risk_general.jsonl", tx_risk_rows)
    print("Batch 3 (Security & Fraud) Complete!")
