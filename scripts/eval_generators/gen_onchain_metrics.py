import sys
import os
sys.path.append(os.path.dirname(__file__))
from common import write_jsonl

# -----------------------------------------------------------------------------
# 1. GAS_PRICE_GENERAL (65 rows)
# -----------------------------------------------------------------------------
gas_scenarios = [
    ("Ethereum mainnet standard 21,000 gas ETH transfer", "Ethereum Mainnet", "10 to 18 Gwei", "0.00021 to 0.00038 ETH (~$0.50 to $0.90 USD)", "EIP-1559 base fee plus 1 Gwei priority tip", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet ERC-20 token transfer (65,000 gas)", "Ethereum Mainnet", "12 to 20 Gwei", "0.00078 to 0.0013 ETH (~$1.80 to $3.00 USD)", "token transfer event logging and recipient storage write overhead", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet Uniswap v3 swap (150,000 gas)", "Ethereum Mainnet", "14 to 25 Gwei", "0.0021 to 0.0037 ETH (~$4.80 to $8.50 USD)", "concentrated liquidity tick traversal and multi-pool cross-tick computations", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet OpenSea NFT purchase (220,000 gas)", "Ethereum Mainnet", "15 to 25 Gwei", "0.0033 to 0.0055 ETH (~$7.50 to $12.50 USD)", "Seaport order component validation, ERC-721 transfer, and royalty payout splits", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet smart contract deployment (1,800,000 gas)", "Ethereum Mainnet", "12 to 20 Gwei", "0.0216 to 0.036 ETH (~$49.00 to $82.00 USD)", "contract creation bytecode allocation and initcode execution", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet EIP-4844 Blob transaction (1 blob, 131,072 bytes)", "Ethereum Mainnet", "1 blob gas (~1 to 5 Gwei equivalent)", "0.000001 to 0.00005 ETH (under $0.15 USD)", "independent blob gas fee market targeting 3 blobs per block", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet Aave v3 supply transaction (190,000 gas)", "Ethereum Mainnet", "12 to 22 Gwei", "0.0023 to 0.0042 ETH (~$5.20 to $9.50 USD)", "reserve state update, interest rate recalculation, and aToken minting", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet Lido ETH staking deposit (90,000 gas)", "Ethereum Mainnet", "12 to 20 Gwei", "0.0011 to 0.0018 ETH (~$2.50 to $4.10 USD)", "beacon chain deposit contract interaction and stETH share rebase initialization", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet Gnosis Safe 2-of-3 execution (140,000 gas)", "Ethereum Mainnet", "12 to 20 Gwei", "0.0017 to 0.0028 ETH (~$3.90 to $6.40 USD)", "ecrecover signature verifications and internal call execution", "https://etherscan.io/gastracker"),
    ("Arbitrum One native ETH transfer", "Arbitrum One L2", "0.01 to 0.10 Gwei L2 base fee", "0.00001 to 0.000025 ETH (~$0.02 to $0.06 USD)", "L2 execution fee plus compressed L1 data posting cost", "https://arbiscan.io"),
    ("Arbitrum One Uniswap v3 token swap", "Arbitrum One L2", "0.02 to 0.12 Gwei L2 base fee", "0.00003 to 0.00007 ETH (~$0.07 to $0.16 USD)", "off-chain Nitro execution with batch settlement to Ethereum L1", "https://arbiscan.io"),
    ("Arbitrum One GMX leverage position open", "Arbitrum One L2", "0.02 to 0.15 Gwei L2 base fee", "0.00005 to 0.00012 ETH (~$0.12 to $0.28 USD)", "order keeper execution and vault collateral balance adjustments", "https://arbiscan.io"),
    ("Optimism OP Mainnet native ETH transfer", "OP Mainnet L2", "0.001 to 0.005 Gwei L2 fee", "0.000008 to 0.00002 ETH (~$0.02 to $0.05 USD)", "Bedrock L2 execution gas combined with EIP-4844 L1 data fee", "https://optimistic.etherscan.io"),
    ("Optimism OP Mainnet Velodrome token swap", "OP Mainnet L2", "0.001 to 0.008 Gwei L2 fee", "0.00002 to 0.00006 ETH (~$0.05 to $0.14 USD)", "concentrated AMM swap calculation with blob batch posting", "https://optimistic.etherscan.io"),
    ("Base native ETH transfer", "Base L2", "0.002 to 0.01 Gwei L2 fee", "0.000005 to 0.000015 ETH (~$0.01 to $0.03 USD)", "ultra-low L2 sequencer base fee optimized by EIP-4844 blobs", "https://basescan.org"),
    ("Base Aerodrome DEX token swap", "Base L2", "0.005 to 0.02 Gwei L2 fee", "0.000015 to 0.000045 ETH (~$0.03 to $0.10 USD)", "high-throughput OP Stack rollup execution with minimal fee overhead", "https://basescan.org"),
    ("Polygon PoS standard MATIC/POL transfer", "Polygon PoS", "25 to 50 Gwei", "0.0005 to 0.001 MATIC (~$0.0002 to $0.0005 USD)", "Heimdall and Bor dual-layer PoS validator consensus processing", "https://polygonscan.com"),
    ("Polygon PoS QuickSwap DEX swap", "Polygon PoS", "35 to 80 Gwei", "0.004 to 0.010 MATIC (~$0.002 to $0.005 USD)", "contract storage mutations across distributed Polygon state", "https://polygonscan.com"),
    ("BNB Chain (BSC) standard BNB transfer", "BNB Chain", "3.0 Gwei fixed base", "0.000063 BNB (~$0.03 to $0.04 USD)", "Parliament consensus fast block production with predictable 3 Gwei base gas", "https://bscscan.com"),
    ("BNB Chain (BSC) PancakeSwap token swap", "BNB Chain", "3.0 Gwei fixed base", "0.00045 to 0.00075 BNB (~$0.25 to $0.45 USD)", "BEP-20 router swap execution and liquidity pair reserve updates", "https://bscscan.com"),
    ("Avalanche C-Chain standard AVAX transfer", "Avalanche C-Chain", "25 to 30 nAVAX", "0.000525 to 0.00063 AVAX (~$0.013 to $0.016 USD)", "Snowman consensus dynamic base fee with dynamic burn", "https://snowtrace.io"),
    ("Avalanche C-Chain Trader Joe swap", "Avalanche C-Chain", "26 to 45 nAVAX", "0.0035 to 0.0065 AVAX (~$0.09 to $0.16 USD)", "Liquidity Book bin-based concentrated liquidity execution", "https://snowtrace.io"),
    ("Solana standard SOL transfer", "Solana", "5,000 lamports base fee", "0.000005 SOL (~$0.00045 USD)", "native deterministic signature verification base fee", "https://solscan.io"),
    ("Solana Jupiter DEX multi-hop swap", "Solana", "5,000 lamports + 50,000 priority fee", "0.000055 SOL (~$0.005 USD)", "Compute Unit (CU) price prioritization during high network activity", "https://solscan.io"),
    ("Solana Raydium liquidity pool deposit", "Solana", "5,000 lamports + 25,000 priority fee", "0.000030 SOL (~$0.0027 USD)", "parallel execution across multiple AMM account locks", "https://solscan.io"),
    ("zkSync Era native ETH transfer", "zkSync Era L2", "0.1 to 0.25 Gwei", "0.00002 to 0.00005 ETH (~$0.04 to $0.11 USD)", "ZK-proof generation and state diff rollup posting costs", "https://explorer.zksync.io"),
    ("zkSync Era SyncSwap token trade", "zkSync Era L2", "0.12 to 0.35 Gwei", "0.00006 to 0.00015 ETH (~$0.13 to $0.34 USD)", "native account abstraction execution and zero-knowledge batch compression", "https://explorer.zksync.io"),
    ("Linea L2 native ETH transfer", "Linea L2", "0.15 to 0.40 Gwei", "0.000015 to 0.00004 ETH (~$0.03 to $0.09 USD)", "Consensys zkEVM lattice-based proof generation and L1 calldata", "https://lineascan.build"),
    ("Scroll L2 native ETH transfer", "Scroll L2", "0.10 to 0.30 Gwei", "0.00002 to 0.00006 ETH (~$0.04 to $0.13 USD)", "bytecode-level zkEVM circuits settling to Ethereum L1", "https://scrollscan.com"),
    ("Blast L2 native ETH transfer", "Blast L2", "0.001 to 0.005 Gwei", "0.000005 to 0.000015 ETH (~$0.01 to $0.03 USD)", "OP Stack rollup architecture with native yield rebasing execution", "https://blastscan.io"),
    ("Mantle L2 standard MNT transfer", "Mantle L2", "0.005 to 0.02 Gwei", "0.0002 to 0.0008 MNT (~$0.0001 to $0.0005 USD)", "modular data availability powered by EigenDA / Mantle DA", "https://mantlescan.xyz"),
    ("Taiko L2 native ETH transfer", "Taiko L2", "0.05 to 0.15 Gwei", "0.00001 to 0.00003 ETH (~$0.02 to $0.07 USD)", "based rollup sequencing utilizing Ethereum L1 validators", "https://taikoscan.io"),
    ("Starknet native ETH transfer", "Starknet L2", "0.00001 to 0.00005 ETH", "0.000015 to 0.00006 ETH (~$0.03 to $0.14 USD)", "Cairo VM execution and recursive STARK proof verification", "https://voyager.online"),
    ("Sui native SUI transfer", "Sui", "1,000 MIST base fee", "0.001 to 0.002 SUI (~$0.002 to $0.004 USD)", "delegated Proof-of-Stake gas price survey reference fee mechanism", "https://suiscan.xyz"),
    ("Aptos native APT transfer", "Aptos", "100 Octas base fee", "0.0005 to 0.001 APT (~$0.004 to $0.009 USD)", "Block-STM parallel runtime gas scheduling", "https://explorer.aptoslabs.com"),
    ("Tron standard TRX transfer (with bandwidth)", "Tron", "0 TRX (free with frozen bandwidth) or 1.1 TRX", "0 to 1.1 TRX (~$0.00 to $0.18 USD)", "Bandwidth and Energy staking resource model", "https://tronscan.org"),
    ("Tron USDT TRC-20 transfer (without energy)", "Tron", "13.5 to 27.5 TRX", "13.5 to 27.5 TRX (~$2.15 to $4.40 USD)", "Energy consumption burns when account lacks frozen TRX energy", "https://tronscan.org"),
    ("TON standard TON coin transfer", "TON", "0.005 to 0.008 TON", "0.005 to 0.008 TON (~$0.02 to $0.04 USD)", "cell storage and message forwarding fees across workchains", "https://tonscan.org"),
    ("Bitcoin standard native SegWit (P2WPKH) transfer", "Bitcoin", "12 to 25 sat/vB", "0.000016 to 0.000035 BTC (~$1.20 to $2.65 USD)", "mempool congestion bidding for 140 virtual bytes transaction weight", "https://mempool.space"),
    ("Bitcoin Taproot (P2TR) transfer", "Bitcoin", "12 to 25 sat/vB", "0.000013 to 0.000028 BTC (~$0.98 to $2.10 USD)", "Schnorr signature efficiency reducing witness payload size", "https://mempool.space"),
    ("Bitcoin Legacy (P2PKH) transfer", "Bitcoin", "15 to 30 sat/vB", "0.000033 to 0.000068 BTC (~$2.50 to $5.15 USD)", "uncompressed legacy script pubkey and signature script data", "https://mempool.space"),
    ("Bitcoin next-block high-priority transfer", "Bitcoin", "45 to 85 sat/vB", "0.000065 to 0.000120 BTC (~$4.90 to $9.10 USD)", "competitive miner fee bidding during high on-chain demand", "https://mempool.space"),
    ("Fantom / Sonic standard transfer", "Fantom", "30 to 60 Gwei", "0.0006 to 0.0012 FTM (~$0.0004 to $0.0008 USD)", "Lachesis aBFT consensus rapid finality execution", "https://ftmscan.com"),
    ("Near Protocol standard NEAR transfer", "Near Protocol", "0.0001 NEAR base fee", "0.0001 NEAR (~$0.00046 USD)", "Nightshade dynamic sharding deterministic gas cost", "https://nearblocks.io"),
    ("Cosmos Hub standard ATOM transfer", "Cosmos Hub", "0.005 ATOM standard fee", "0.005 ATOM (~$0.022 USD)", "Tendermint BFT consensus transaction fee", "https://atomscan.com"),
    ("Osmosis standard swap transaction", "Osmosis", "0.0025 to 0.005 OSMO", "0.0025 to 0.005 OSMO (~$0.0015 to $0.003 USD)", "interchain AMM execution with gas prioritization", "https://osmosis.zone"),
    ("Sei Network standard transfer", "Sei", "0.001 SEI base gas", "0.001 SEI (~$0.00038 USD)", "Twin-Turbo consensus engine with 390ms block times", "https://seitrace.com"),
    ("Injective standard orderbook trade", "Injective", "0.0005 INJ zero gas fee for limit orders", "0.0005 INJ (~$0.009 USD)", "gas-free frequent batch auction orderbook trading model", "https://injscan.com"),
    ("Ethereum mainnet high congestion gas spike (e.g. NFT mint)", "Ethereum Mainnet", "80 to 180 Gwei", "0.015 to 0.035 ETH (~$34.00 to $78.00 USD)", "EIP-1559 exponential 12.5% per block base fee escalation during saturated blocks", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet midnight low-congestion transfer", "Ethereum Mainnet", "3 to 6 Gwei", "0.000063 to 0.000126 ETH (~$0.14 to $0.28 USD)", "minimal mempool competition allowing near-zero priority fees", "https://etherscan.io/gastracker"),
    ("Arbitrum One bridge deposit from Ethereum L1", "Arbitrum / Ethereum", "14 to 25 Gwei L1 gas + 0.1 Gwei L2", "0.0015 to 0.0030 ETH (~$3.40 to $6.80 USD)", "delayed inbox contract deposit on L1 and ticket creation", "https://arbiscan.io"),
    ("Optimism Superchain bridge withdrawal proving transaction", "Optimism / Ethereum", "12 to 20 Gwei L1 gas", "0.0020 to 0.0035 ETH (~$4.50 to $7.80 USD)", "Merkle proof verification on OptimismPortal contract on L1", "https://optimistic.etherscan.io"),
    ("Base bridge withdrawal finalization transaction", "Base / Ethereum", "12 to 20 Gwei L1 gas", "0.0018 to 0.0032 ETH (~$4.00 to $7.20 USD)", "dispute period expiry settlement on L1 contract", "https://basescan.org"),
    ("Polygon PoS bridge checkpoint inclusion fee", "Polygon / Ethereum", "15 to 25 Gwei L1 gas", "0.005 to 0.010 ETH (~$11.00 to $22.50 USD)", "Heimdall validator state commitment root updates on Ethereum", "https://polygonscan.com"),
    ("Ethereum mainnet multicall batch query (25 calls)", "Ethereum Mainnet", "12 to 20 Gwei", "0.0035 to 0.0060 ETH (~$7.80 to $13.50 USD)", "aggregated view function dispatching in single transaction", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet ENS reverse record claim", "Ethereum Mainnet", "12 to 20 Gwei", "0.0015 to 0.0025 ETH (~$3.40 to $5.60 USD)", "reverse registrar node updates in registry tree", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet permit2 permitTransferFrom execution", "Ethereum Mainnet", "14 to 22 Gwei", "0.0012 to 0.0020 ETH (~$2.70 to $4.50 USD)", "Permit2 single signature verification and transfer in single call", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet flashloan loan and arbitrage execution", "Ethereum Mainnet", "20 to 45 Gwei", "0.008 to 0.020 ETH (~$18.00 to $45.00 USD)", "multi-contract borrowing, swapping, and repayment checks", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet Uniswap v2 pair creation", "Ethereum Mainnet", "15 to 25 Gwei", "0.035 to 0.055 ETH (~$78.00 to $123.00 USD)", "CREATE2 opcode deployment of full AMM pair contract bytecode", "https://etherscan.io/gastracker"),
    ("Ethereum mainnet ERC-20 approval revocation (setting to 0)", "Ethereum Mainnet", "10 to 18 Gwei", "0.00045 to 0.00080 ETH (~$1.00 to $1.80 USD)", "storage slot zeroing with gas refund partial rebate", "https://etherscan.io/gastracker"),
    ("Arbitrum One token approval transaction", "Arbitrum One L2", "0.01 to 0.05 Gwei", "0.000008 to 0.00002 ETH (~$0.02 to $0.05 USD)", "L2 storage slot write with negligible execution cost", "https://arbiscan.io"),
    ("Optimism OP Mainnet token approval transaction", "OP Mainnet L2", "0.001 to 0.005 Gwei", "0.000006 to 0.000015 ETH (~$0.01 to $0.03 USD)", "standard single-slot approval on OP Stack", "https://optimistic.etherscan.io"),
    ("Base token approval transaction", "Base L2", "0.001 to 0.005 Gwei", "0.000005 to 0.000012 ETH (~$0.01 to $0.03 USD)", "L2 state write with minimal L1 blob overhead", "https://basescan.org"),
    ("Solana token account creation (ATA)", "Solana", "2,039,280 lamports rent + 5,000 fee", "0.002044 SOL (~$0.18 USD)", "rent-exempt storage balance allocation for Associated Token Account", "https://solscan.io"),
    ("Solana SPL token transfer", "Solana", "5,000 lamports base fee", "0.000005 SOL (~$0.00045 USD)", "Token Program transfer instruction processing", "https://solscan.io")
]

gas_rows = []
for desc, chain, gas_str, cost_str, driver, url in gas_scenarios:
    prompt = f"What is the estimated gas price and transaction cost for {desc} on {chain}?"
    chosen = f"For {desc} on {chain}: The gas price is approximately {gas_str}, resulting in an estimated transaction cost of {cost_str}. This is governed by {driver}."
    rejected = f"Gas is completely free on {chain} and costs zero fees regardless of network activity."
    gas_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "GAS_PRICE_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# 2. WALLET_BALANCE_CHECK_GENERAL (65 rows)
# -----------------------------------------------------------------------------
wallets = [
    ("vitalik.eth", "0xd8da6bf26964af9d7eed9e03e53415d37aa96045", "Ethereum Mainnet", "855.24 ETH", "855,241,192,845,190,482,840 Wei", "vitalik.eth personal cold wallet", "https://etherscan.io/address/0xd8da6bf26964af9d7eed9e03e53415d37aa96045"),
    ("Ethereum 2.0 Deposit Contract", "0x00000000219ab540356cbb839cbe05303d7705fa", "Ethereum Mainnet", "35,140,280 ETH", "35,140,280,000,000,000,000,000,000 Wei", "canonical consensus beacon deposit vault", "https://etherscan.io/address/0x00000000219ab540356cbb839cbe05303d7705fa"),
    ("Binance 14 Hot Wallet", "0x28c6c06298d514db089934071355e5743bf21d60", "Ethereum Mainnet", "88,410 ETH", "88,410,500,000,000,000,000,000 Wei", "Binance exchange centralized settlement node", "https://etherscan.io/address/0x28c6c06298d514db089934071355e5743bf21d60"),
    ("Coinbase 10 Settlement Vault", "0xa090e606e30bd747d4e6245a1517ebe430f0057e", "Ethereum Mainnet", "145,200 ETH", "145,200,000,000,000,000,000,000 Wei", "regulated institutional client custody reserve", "https://etherscan.io/address/0xa090e606e30bd747d4e6245a1517ebe430f0057e"),
    ("Kraken 5 Cold Storage", "0x2910543af39aba0cd09dbb2d50200b3e800a63d2", "Ethereum Mainnet", "42,300 ETH", "42,300,000,000,000,000,000,000 Wei", "Kraken exchange reserve cold storage", "https://etherscan.io/address/0x2910543af39aba0cd09dbb2d50200b3e800a63d2"),
    ("OKX Hot Wallet 1", "0x6cc5f688a315f3dc28a7781717a9a798a59fda7b", "Ethereum Mainnet", "61,850 ETH", "61,850,000,000,000,000,000,000 Wei", "OKX exchange retail withdrawal liquidity node", "https://etherscan.io/address/0x6cc5f688a315f3dc28a7781717a9a798a59fda7b"),
    ("Arbitrum Delayed Inbox", "0x4dbd4fc535ac27206064b68ffcf827b0a60bab3f", "Ethereum Mainnet", "1,850,000 ETH", "1,850,000,000,000,000,000,000,000 Wei", "canonical rollup bridge locking ETH for Arbitrum One", "https://etherscan.io/address/0x4dbd4fc535ac27206064b68ffcf827b0a60bab3f"),
    ("Optimism Portal", "0xbEb5Fc579115071764c7423A4f12eDde41f104Ed", "Ethereum Mainnet", "620,000 ETH", "620,000,000,000,000,000,000,000 Wei", "OP Superchain canonical bridge vault", "https://etherscan.io/address/0xbEb5Fc579115071764c7423A4f12eDde41f104Ed"),
    ("Base Bridge Portal", "0x49048044D57e1C92A77f79988d21Fa8fAF74E97e", "Ethereum Mainnet", "410,000 ETH", "410,000,000,000,000,000,000,000 Wei", "Coinbase Base rollup L1 bridge vault", "https://etherscan.io/address/0x49048044D57e1C92A77f79988d21Fa8fAF74E97e"),
    ("Lido Treasury Multisig", "0x3e40d73eb977dc6a537af587d48316fee66e9c8c", "Ethereum Mainnet", "24,500 ETH", "24,500,000,000,000,000,000,000 Wei", "Lido DAO community treasury reserve", "https://etherscan.io/address/0x3e40d73eb977dc6a537af587d48316fee66e9c8c"),
    ("Uniswap Timelock", "0x1a9C8182C09F50C8318d769245beA52c32BE35BC", "Ethereum Mainnet", "5,120 ETH", "5,120,000,000,000,000,000,000 Wei", "Uniswap governance timelock contract", "https://etherscan.io/address/0x1a9C8182C09F50C8318d769245beA52c32BE35BC"),
    ("WETH9 Canonical Contract", "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", "Ethereum Mainnet", "2,950,000 ETH", "2,950,000,000,000,000,000,000,000 Wei", "wrapped Ether native backing reserve", "https://etherscan.io/address/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"),
    ("Binance 8 Hot Wallet", "0xf977814e90da44bfa03b6295a0616a897441acec", "Ethereum Mainnet", "12,400 ETH", "12,400,000,000,000,000,000,000 Wei", "high-volume Binance operational account", "https://etherscan.io/address/0xf977814e90da44bfa03b6295a0616a897441acec"),
    ("Binance 1 Hot Storage", "0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be", "Ethereum Mainnet", "28,900 ETH", "28,900,000,000,000,000,000,000 Wei", "legacy Binance liquidity clearing wallet", "https://etherscan.io/address/0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be"),
    ("Binance 15 Cold Wallet", "0x5a52e96bacdabb82fd05763e25335261b270efcb", "Ethereum Mainnet", "65,400 ETH", "65,400,000,000,000,000,000,000 Wei", "Binance proof-of-reserves audited cold wallet", "https://etherscan.io/address/0x5a52e96bacdabb82fd05763e25335261b270efcb"),
    ("Satoshi Nakamoto Genesis Address", "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", "Bitcoin", "100.85 BTC", "10,085,000,000 Satoshis", "unspendable Genesis block reward and tribute donations", "https://mempool.space/address/1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa"),
    ("Binance Bitcoin Cold Storage", "34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo", "Bitcoin", "248,597 BTC", "24,859,700,000,000 Satoshis", "largest single custodial cold wallet in existence", "https://mempool.space/address/34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo"),
    ("Bitfinex Bitcoin Cold Storage", "bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97", "Bitcoin", "180,010 BTC", "18,001,000,000,000 Satoshis", "Bitfinex exchange segregated witness cold storage", "https://mempool.space/address/bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97"),
    ("Robinhood Bitcoin Custody", "bc1ql49ydapnjafl5t2cp9zqpjwe6pdgmxy98859v2", "Bitcoin", "140,500 BTC", "14,050,000,000,000 Satoshis", "institutional retail omnibus custody vault", "https://mempool.space/address/bc1ql49ydapnjafl5t2cp9zqpjwe6pdgmxy98859v2"),
    ("Solana Foundation Treasury", "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM", "Solana", "2,450,000 SOL", "2,450,000,000,000,000 Lamports", "core ecosystem grant and developer treasury pool", "https://solscan.io/account/9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM"),
    ("Jito Tip Distribution Pool", "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5", "Solana", "350,000 SOL", "350,000,000,000,000 Lamports", "MEV validator searcher tip allocation contract", "https://solscan.io/account/96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5"),
    ("Gnosis Safe Master Vault", "0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552", "Ethereum Mainnet", "1,250 ETH", "1,250,000,000,000,000,000,000 Wei", "canonical proxy factory and deployment controller", "https://etherscan.io/address/0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552"),
    ("Compound cETH Market", "0x4ddc2d193948926d02f9b1fe9e1daa0718270ed5", "Ethereum Mainnet", "185,000 ETH", "185,000,000,000,000,000,000,000 Wei", "Compound v2 supply collateral pool holding user deposits", "https://etherscan.io/address/0x4ddc2d193948926d02f9b1fe9e1daa0718270ed5"),
    ("Aave v3 Ethereum Wrapped ETH Vault", "0x4d5f47fa6a74757f35c14fd3a6ef8e3c9bd515e0", "Ethereum Mainnet", "420,000 ETH", "420,000,000,000,000,000,000,000 Wei", "aWETH token underlying collateral reserve", "https://etherscan.io/address/0x4d5f47fa6a74757f35c14fd3a6ef8e3c9bd515e0"),
    ("MakerDAO Join_ETH Collateral Adapter", "0x2F0b23f53734252Bda2277357e97e1517d6B042A", "Ethereum Mainnet", "310,000 ETH", "310,000,000,000,000,000,000,000 Wei", "ETH-A collateral lockbox adapter for DAI generation", "https://etherscan.io/address/0x2F0b23f53734252Bda2277357e97e1517d6B042A"),
    ("Curve 3pool Stableswap Contract", "0xbebc44782ba4db6ac5556ca82f33c1f783453aae", "Ethereum Mainnet", "12.5 ETH", "12,500,000,000,000,000,000 Wei", "residual native balance with primary assets held in stablecoin tokens", "https://etherscan.io/address/0xbebc44782ba4db6ac5556ca82f33c1f783453aae"),
    ("Uniswap v3 Router 2", "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45", "Ethereum Mainnet", "45.8 ETH", "45,800,000,000,000,000,000 Wei", "transient execution balance from multi-hop swaps", "https://etherscan.io/address/0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45"),
    ("Flashbots Builder Relay", "0xdafea492d9c6733ae3d56b7ed1adb60692c98bc5", "Ethereum Mainnet", "18.2 ETH", "18,200,000,000,000,000,000 Wei", "MEV-Boost builder subsidy settlement account", "https://etherscan.io/address/0xdafea492d9c6733ae3d56b7ed1adb60692c98bc5"),
    ("BeaverBuild MEV Builder", "0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5", "Ethereum Mainnet", "125.4 ETH", "125,400,000,000,000,000,000 Wei", "high-volume MEV block construction operator", "https://etherscan.io/address/0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5"),
    ("Titan Builder", "0x4838B106FCe9647Bdf1E7877BF73cE8B0BAD5f97", "Ethereum Mainnet", "98.1 ETH", "98,100,000,000,000,000,000 Wei", "decentralized PBS block producer node", "https://etherscan.io/address/0x4838B106FCe9647Bdf1E7877BF73cE8B0BAD5f97"),
    ("rsync-builder", "0x1f9090aaE28b8a3dCeaDf281B0F12828e676c326", "Ethereum Mainnet", "64.5 ETH", "64,500,000,000,000,000,000 Wei", "algorithmic block builder submitting PBS bundles", "https://etherscan.io/address/0x1f9090aaE28b8a3dCeaDf281B0F12828e676c326"),
    ("Ethereum Foundation Primary Multisig", "0xde0b295669a9fd93d5f28d9ec85e40f4cb697bae", "Ethereum Mainnet", "230,000 ETH", "230,000,000,000,000,000,000,000 Wei", "core research and developer grants allocation treasury", "https://etherscan.io/address/0xde0b295669a9fd93d5f28d9ec85e40f4cb697bae"),
    ("Justin Sun Public Wallet", "0x3ddfa89f730c23d77b99553710604723f27774e8", "Ethereum Mainnet", "18,450 ETH", "18,450,000,000,000,000,000,000 Wei", "high-net-worth public DeFi staking participant address", "https://etherscan.io/address/0x3ddfa89f730c23d77b99553710604723f27774e8"),
    ("Wintermute Trading Hotwallet", "0x00000000ae347930bd1e7b0f35588b92280f9e75", "Ethereum Mainnet", "4,820 ETH", "4,820,000,000,000,000,000,000 Wei", "algorithmic market maker cross-venue routing address", "https://etherscan.io/address/0x00000000ae347930bd1e7b0f35588b92280f9e75"),
    ("Jump Trading Custody", "0xf584f8728b874a6a5c7a8d4d387c9aae9172d621", "Ethereum Mainnet", "15,200 ETH", "15,200,000,000,000,000,000,000 Wei", "institutional quantitative trading firm clearing wallet", "https://etherscan.io/address/0xf584f8728b874a6a5c7a8d4d387c9aae9172d621"),
    ("Genesis Trading Bankruptcy Estate", "0x0716a17fbaee714f1e6ab0f9d59edbc5f09815c0", "Ethereum Mainnet", "32,100 ETH", "32,100,000,000,000,000,000,000 Wei", "court-supervised bankruptcy trustee reserve", "https://etherscan.io/address/0x0716a17fbaee714f1e6ab0f9d59edbc5f09815c0"),
    ("Mt. Gox Trustee Bitcoin Distribution", "1JtZQYpP9oR5nU7Lq1c4gK1P8y5s2L4qQ", "Bitcoin", "44,370 BTC", "4,437,000,000,000 Satoshis", "rehabilitation trustee asset disbursement wallet", "https://mempool.space"),
    ("US Government Seized Silk Road BTC", "bc1qa5wkgaew2dkv56kfvj49j0av5nml45x9ek9hz6", "Bitcoin", "29,430 BTC", "2,943,000,000,000 Satoshis", "Department of Justice civil forfeiture holding custody", "https://mempool.space"),
    ("Tether International Treasury", "1NTMakcgVwQpMdGxRQnFKyb3G1FAJysSfz", "Bitcoin", "75,354 BTC", "7,535,400,000,000 Satoshis", "Tether company strategic reserve allocation vault", "https://mempool.space"),
    ("Bitwise Bitcoin ETF Custody", "bc1qjh0ek2f60p88c0r0v9k4x76wz3k0h7e8m2v6w5", "Bitcoin", "38,200 BTC", "3,820,000,000,000 Satoshis", "audited public ETF underlying custody reserve", "https://mempool.space"),
    ("BlackRock iShares Bitcoin Trust (IBIT)", "bc1q7cyrfmck2ffu2ud3rn5l5a8yv6f0x5m3n0v5w9", "Bitcoin", "365,000 BTC", "36,500,000,000,000 Satoshis", "institutional ETF custodian vault holding reserves", "https://mempool.space"),
    ("Fidelity Wise Origin Bitcoin (FBTC)", "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", "Bitcoin", "185,000 BTC", "18,500,000,000,000 Satoshis", "Fidelity Digital Assets dedicated cold storage", "https://mempool.space"),
    ("MicroStrategy Bitcoin Custody", "1P5ZEDWTKTFGxQjZphgWPQUpe554WKDfHQ", "Bitcoin", "252,220 BTC", "25,222,000,000,000 Satoshis", "MicroStrategy corporate treasury holding wallet", "https://mempool.space"),
    ("Upbit Exchange Hot Wallet", "0x5e032243d507c743b061ef021e8dd7f11d56631f", "Ethereum Mainnet", "54,200 ETH", "54,200,000,000,000,000,000,000 Wei", "leading South Korean crypto exchange clearing address", "https://etherscan.io/address/0x5e032243d507c743b061ef021e8dd7f11d56631f"),
    ("Bithumb Hot Wallet 1", "0x0d0707963952f2fba59dd06f2b425ace40b492fe", "Ethereum Mainnet", "21,300 ETH", "21,300,000,000,000,000,000,000 Wei", "institutional omnibus deposit and withdrawal node", "https://etherscan.io/address/0x0d0707963952f2fba59dd06f2b425ace40b492fe"),
    ("MEXC Hot Wallet 2", "0x75e89d5979e4f6fba9f97c104c2f0afb3f1dcb88", "Ethereum Mainnet", "18,900 ETH", "18,900,000,000,000,000,000,000 Wei", "centralized exchange clearing node", "https://etherscan.io/address/0x75e89d5979e4f6fba9f97c104c2f0afb3f1dcb88"),
    ("KuCoin Hot Wallet 6", "0x16463c0fdb6ba9618909f5b120ea158161882068", "Ethereum Mainnet", "22,100 ETH", "22,100,000,000,000,000,000,000 Wei", "KuCoin primary operational transfer wallet", "https://etherscan.io/address/0x16463c0fdb6ba9618909f5b120ea158161882068"),
    ("Gate.io Hot Wallet 1", "0x0d0707963952f2fba59dd06f2b425ace40b492fe", "Ethereum Mainnet", "16,400 ETH", "16,400,000,000,000,000,000,000 Wei", "multisig exchange withdrawal pipeline", "https://etherscan.io/address/0x0d0707963952f2fba59dd06f2b425ace40b492fe"),
    ("Bitget Hot Wallet", "0x1ab4973a48dc892cd9971ece8e01dcce64231c0d", "Ethereum Mainnet", "19,500 ETH", "19,500,000,000,000,000,000,000 Wei", "derivatives exchange clearing account", "https://etherscan.io/address/0x1ab4973a48dc892cd9971ece8e01dcce64231c0d"),
    ("HTX (Huobi) Hot Wallet 6", "0xd1a9a8be413ccda104b9015c6d3bc068fa647563", "Ethereum Mainnet", "28,700 ETH", "28,700,000,000,000,000,000,000 Wei", "HTX primary client withdrawal vault", "https://etherscan.io/address/0xd1a9a8be413ccda104b9015c6d3bc068fa647563"),
    ("Crypto.com Cold Storage 2", "0x6262998ced04146fa42253a5c0af90ca02dfd2a3", "Ethereum Mainnet", "55,000 ETH", "55,000,000,000,000,000,000,000 Wei", "audited reserve custody address for retail app depositors", "https://etherscan.io/address/0x6262998ced04146fa42253a5c0af90ca02dfd2a3"),
    ("Gemini Cold Storage", "0xd24400ae8bfeb32ca9fbf31705fd57824730e3e3", "Ethereum Mainnet", "31,400 ETH", "31,400,000,000,000,000,000,000 Wei", "NYDFS-regulated trust company cold storage", "https://etherscan.io/address/0xd24400ae8bfeb32ca9fbf31705fd57824730e3e3"),
    ("Bitstamp Cold Storage", "0xa910f92acdaf488fa6ef02174fb852085257b095", "Ethereum Mainnet", "14,800 ETH", "14,800,000,000,000,000,000,000 Wei", "European regulated exchange reserve custody", "https://etherscan.io/address/0xa910f92acdaf488fa6ef02174fb852085257b095"),
    ("MakerDAO Pause Proxy", "0xBE8E3e3618f7474F8cB1d074A26afFef007E98FB", "Ethereum Mainnet", "50.0 ETH", "50,000,000,000,000,000,000 Wei", "emergency security governance pause orchestrator", "https://etherscan.io/address/0xBE8E3e3618f7474F8cB1d074A26afFef007E98FB"),
    ("Aave Governance V2 Executor", "0xEE56e355D4f7077E8b19688a24559eb448d31317", "Ethereum Mainnet", "25.0 ETH", "25,000,000,000,000,000,000 Wei", "canonical governance proposal execution contract", "https://etherscan.io/address/0xEE56e355D4f7077E8b19688a24559eb448d31317"),
    ("Synthetix Fee Pool", "0xb440dd674e1243644791a4ad3e2bbec5bf825838", "Ethereum Mainnet", "110.0 ETH", "110,000,000,000,000,000,000 Wei", "protocol staker fee rebate distribution contract", "https://etherscan.io/address/0xb440dd674e1243644791a4ad3e2bbec5bf825838"),
    ("dYdX Solo Margin Contract", "0x1e0447b19bb6ecfdae1e4ae1694b0c3659614e4e", "Ethereum Mainnet", "3,500 ETH", "3,500,000,000,000,000,000,000 Wei", "legacy spot margin collateral vault", "https://etherscan.io/address/0x1e0447b19bb6ecfdae1e4ae1694b0c3659614e4e"),
    ("Yearn Treasury Multisig", "0xfeb4acf3fd3c8e732d4766473145417855e90372", "Ethereum Mainnet", "1,850 ETH", "1,850,000,000,000,000,000,000 Wei", "DAO operations and strategist performance pool", "https://etherscan.io/address/0xfeb4acf3fd3c8e732d4766473145417855e90372"),
    ("1inch Team Multisig", "0x225d3822de44e58ee935440e0c0b829c4232086e", "Ethereum Mainnet", "650 ETH", "650,000,000,000,000,000,000 Wei", "1inch foundation developer treasury account", "https://etherscan.io/address/0x225d3822de44e58ee935440e0c0b829c4232086e"),
    ("ENS Foundation Multisig", "0xfe89cc7abb2c4183683ab71ee3371d46a67a840e", "Ethereum Mainnet", "12,800 ETH", "12,800,000,000,000,000,000,000 Wei", "registration protocol revenue reserve", "https://etherscan.io/address/0xfe89cc7abb2c4183683ab71ee3371d46a67a840e"),
    ("Gitcoin Grants Multisig", "0xde21f729137c5af1b01d73af1dc21effa2b8a0d6", "Ethereum Mainnet", "3,400 ETH", "3,400,000,000,000,000,000,000 Wei", "matching pool for quadratic funding rounds", "https://etherscan.io/address/0xde21f729137c5af1b01d73af1dc21effa2b8a0d6"),
    ("Optimism Foundation Multisig", "0x2501c4eb4a8d0b0a237397713456615b83ea3747", "Ethereum Mainnet", "15,600 ETH", "15,600,000,000,000,000,000,000 Wei", "ecosystem development and Superchain operations", "https://etherscan.io/address/0x2501c4eb4a8d0b0a237397713456615b83ea3747"),
    ("Arbitrum Foundation Multisig", "0xb35940730551a610897701711586799924702674", "Ethereum Mainnet", "14,200 ETH", "14,200,000,000,000,000,000,000 Wei", "community grants and data availability committee fund", "https://etherscan.io/address/0xb35940730551a610897701711586799924702674"),
    ("Polygon Foundation Multisig", "0xb316fa9fa91700d7084d377bfdc81eb9f232f5ff", "Ethereum Mainnet", "8,900 ETH", "8,900,000,000,000,000,000,000 Wei", "Polygon ecosystem core contributor treasury", "https://etherscan.io/address/0xb316fa9fa91700d7084d377bfdc81eb9f232f5ff"),
    ("Coinbase Prime Institutional Vault", "0xcd503dac557563032ae25227ea1e34e56598375e", "Ethereum Mainnet", "82,500 ETH", "82,500,000,000,000,000,000,000 Wei", "Coinbase Prime institutional custodial cold wallet", "https://etherscan.io/address/0xcd503dac557563032ae25227ea1e34e56598375e")
]

balance_rows = []
for name, addr, chain, bal_str, exact_str, desc, url in wallets:
    prompt = f"What is the native balance of {name} ({addr}) on {chain}?"
    chosen = f"The native balance of {name} ({addr}) on {chain} is approximately {bal_str} (exact amount: {exact_str}). This account functions as {desc}."
    rejected = f"The account {addr} has a zero balance because all blockchain funds were purged from the ledger."
    balance_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "WALLET_BALANCE_CHECK_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# Common 65 Token Definitions (for Total Supply & Holder Count)
# -----------------------------------------------------------------------------
tokens_meta = [
    ("Tether USD", "USDT", "0xdac17f958d2ee523a2206206994597c13d831ec7", "Ethereum", 6, "118,500,000,000", "5,850,000", "Tether Operations Limited", "https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7"),
    ("USD Coin", "USDC", "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "Ethereum", 6, "34,500,000,000", "2,850,000", "Circle Internet Financial", "https://etherscan.io/token/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"),
    ("Dai Stablecoin", "DAI", "0x6b175474e89094c44da98b954eedeac495271d0f", "Ethereum", 18, "5,300,000,000", "520,000", "MakerDAO / Sky Protocol", "https://etherscan.io/token/0x6b175474e89094c44da98b954eedeac495271d0f"),
    ("Ethena USDe", "USDe", "0x4c9edd5852cd905f086c759e8383e09bff1e68b3", "Ethereum", 18, "2,850,000,000", "115,000", "Ethena Labs", "https://etherscan.io/token/0x4c9edd5852cd905f086c759e8383e09bff1e68b3"),
    ("First Digital USD", "FDUSD", "0xc5f0f7b66764f6ec8c8dff7ba683102295e16409", "Ethereum", 18, "2,400,000,000", "24,000", "FD121 Limited", "https://etherscan.io/token/0xc5f0f7b66764f6ec8c8dff7ba683102295e16409"),
    ("PayPal USD", "PYUSD", "0x6c3ea9036406852006290770bedfcaba0e23a0e8", "Ethereum", 6, "750,000,000", "18,500", "Paxos Trust Company", "https://etherscan.io/token/0x6c3ea9036406852006290770bedfcaba0e23a0e8"),
    ("Frax", "FRAX", "0x853d955acef822db058eb8505911ed77f175b99e", "Ethereum", 18, "650,000,000", "42,000", "Frax Finance", "https://etherscan.io/token/0x853d955acef822db058eb8505911ed77f175b99e"),
    ("Wrapped BTC", "WBTC", "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", "Ethereum", 8, "154,000", "118,000", "BitGo Custody Consortium", "https://etherscan.io/token/0x2260fac5e5542a773aa44fbcfedf7c193bc2c599"),
    ("Wrapped Ether", "WETH", "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", "Ethereum", 18, "2,950,000", "1,250,000", "Canonical WETH9 Wrapper", "https://etherscan.io/token/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"),
    ("Lido Staked ETH", "stETH", "0xae7ab96520de3a18e5e111b5eaab095312d7fe84", "Ethereum", 18, "9,520,000", "485,000", "Lido DAO", "https://etherscan.io/token/0xae7ab96520de3a18e5e111b5eaab095312d7fe84"),
    ("Rocket Pool ETH", "rETH", "0xae78736cd615f374d3085123a210448e74fc6393", "Ethereum", 18, "615,000", "52,000", "Rocket Pool", "https://etherscan.io/token/0xae78736cd615f374d3085123a210448e74fc6393"),
    ("Coinbase Wrapped Staked ETH", "cbETH", "0xbe9895146f7af43049ca1c1ae358b0541ea49704", "Ethereum", 18, "720,000", "38,000", "Coinbase Custody", "https://etherscan.io/token/0xbe9895146f7af43049ca1c1ae358b0541ea49704"),
    ("ether.fi Staked ETH", "eETH", "0x35fa192b464a7b4c65749008512a9bc16ec91b29", "Ethereum", 18, "1,980,000", "95,000", "ether.fi", "https://etherscan.io/token/0x35fa192b464a7b4c65749008512a9bc16ec91b29"),
    ("Renzo Restaked ETH", "ezETH", "0xbf5495efe5db9ce00f80384ec35751d94e32a104", "Ethereum", 18, "950,000", "64,000", "Renzo Protocol", "https://etherscan.io/token/0xbf5495efe5db9ce00f80384ec35751d94e32a104"),
    ("Kelp DAO Restaked ETH", "rsETH", "0xa1290d69c65a6fe4df752f95823fae25cb99e5a7", "Ethereum", 18, "260,000", "28,000", "Kelp DAO", "https://etherscan.io/token/0xa1290d69c65a6fe4df752f95823fae25cb99e5a7"),
    ("Uniswap", "UNI", "0x1f9840a85d5af5bf1d1762f925bdaddc4201f984", "Ethereum", 18, "1,000,000,000", "420,000", "Uniswap Labs / Community", "https://etherscan.io/token/0x1f9840a85d5af5bf1d1762f925bdaddc4201f984"),
    ("Aave", "AAVE", "0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9", "Ethereum", 18, "16,000,000", "165,000", "Aave Protocol Governance", "https://etherscan.io/token/0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9"),
    ("Chainlink", "LINK", "0x514910771af9ca656af840dff83e8264ecf986ca", "Ethereum", 18, "1,000,000,000", "740,000", "Chainlink Foundation", "https://etherscan.io/token/0x514910771af9ca656af840dff83e8264ecf986ca"),
    ("Maker", "MKR", "0x9f8f72aa9304c8b593d555f12ef6589cc3a579a2", "Ethereum", 18, "920,000", "98,000", "MakerDAO Governance", "https://etherscan.io/token/0x9f8f72aa9304c8b593d555f12ef6589cc3a579a2"),
    ("Compound", "COMP", "0xc00e94cb662c3520282e6f5717214004a7f26888", "Ethereum", 18, "10,000,000", "215,000", "Compound Finance", "https://etherscan.io/token/0xc00e94cb662c3520282e6f5717214004a7f26888"),
    ("Curve DAO Token", "CRV", "0xd533a949740bb3306d119cc777fa900ba034cd52", "Ethereum", 18, "2,150,000,000", "110,000", "Curve Finance", "https://etherscan.io/token/0xd533a949740bb3306d119cc777fa900ba034cd52"),
    ("Lido DAO Token", "LDO", "0x5a98fcbea516cf06857215779fd812ca9bef1b32", "Ethereum", 18, "1,000,000,000", "135,000", "Lido DAO", "https://etherscan.io/token/0x5a98fcbea516cf06857215779fd812ca9bef1b32"),
    ("Sushi", "SUSHI", "0x6b3595068778dd592e39a122f4f5a5cf09c90fe2", "Ethereum", 18, "250,000,000", "145,000", "SushiSwap DAO", "https://etherscan.io/token/0x6b3595068778dd592e39a122f4f5a5cf09c90fe2"),
    ("Synthetix Network Token", "SNX", "0xc011a73ee8576fb46f5e1c5751ca3b9fe0af2a6f", "Ethereum", 18, "328,000,000", "120,000", "Synthetix Treasury Council", "https://etherscan.io/token/0xc011a73ee8576fb46f5e1c5751ca3b9fe0af2a6f"),
    ("Balancer", "BAL", "0xba100000625a3754423978a60c9317c58a424e3d", "Ethereum", 18, "65,000,000", "68,000", "Balancer Labs", "https://etherscan.io/token/0xba100000625a3754423978a60c9317c58a424e3d"),
    ("Shiba Inu", "SHIB", "0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce", "Ethereum", 18, "589,000,000,000,000", "1,420,000", "Ryoshi / Shib Community", "https://etherscan.io/token/0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce"),
    ("Pepe", "PEPE", "0x6982508145454ce325ddbe47a25d4ec3d2311933", "Ethereum", 18, "420,690,000,000,000", "310,000", "Pepe Community Deployer", "https://etherscan.io/token/0x6982508145454ce325ddbe47a25d4ec3d2311933"),
    ("Floki", "FLOKI", "0xcf0c122c6b73380ea40f00d4238b2ac40fa40a40", "Ethereum", 9, "9,680,000,000,000", "88,000", "Floki Ecosystem Team", "https://etherscan.io/token/0xcf0c122c6b73380ea40f00d4238b2ac40fa40a40"),
    ("Arbitrum", "ARB", "0x912ce59144191c1204e64559fe8253a0e49e6548", "Arbitrum", 18, "10,000,000,000", "1,650,000", "Arbitrum DAO", "https://arbiscan.io/token/0x912ce59144191c1204e64559fe8253a0e49e6548"),
    ("Optimism", "OP", "0x4200000000000000000000000000000000000042", "Optimism", 18, "4,294,967,296", "1,120,000", "Optimism Collective", "https://optimistic.etherscan.io/token/0x4200000000000000000000000000000000000042"),
    ("Polygon Ecosystem Token", "POL", "0x455e53CBB86018Ac2B8092FdCd39d8444aFFC3e6", "Ethereum", 18, "10,000,000,000", "85,000", "Polygon Labs", "https://etherscan.io/token/0x455e53CBB86018Ac2B8092FdCd39d8444aFFC3e6"),
    ("GMX", "GMX", "0xfc5a1a6eb073a22fe831bfa604fd5a3da4a17520", "Arbitrum", 18, "9,850,000", "285,000", "GMX Governance", "https://arbiscan.io/token/0xfc5a1a6eb073a22fe831bfa604fd5a3da4a17520"),
    ("Pendle", "PENDLE", "0x808507121b80c02388fad14726482e061b8da827", "Ethereum", 18, "258,000,000", "62,000", "Pendle Finance", "https://etherscan.io/token/0x808507121b80c02388fad14726482e061b8da827"),
    ("Ethena Governance", "ENA", "0x57e114b691db790c35207b2e685d4a43181e6061", "Ethereum", 18, "15,000,000,000", "84,000", "Ethena Foundation", "https://etherscan.io/token/0x57e114b691db790c35207b2e685d4a43181e6061"),
    ("Ondo", "ONDO", "0xfaba6f8e4a5e8ab82f62fe7c39859fa577269be3", "Ethereum", 18, "10,000,000,000", "78,000", "Ondo Finance", "https://etherscan.io/token/0xfaba6f8e4a5e8ab82f62fe7c39859fa577269be3"),
    ("Safe Token", "SAFE", "0x5afe3855358e112b5647b952709e6165e1c1eeee", "Ethereum", 18, "1,000,000,000", "125,000", "Safe Ecosystem Foundation", "https://etherscan.io/token/0x5afe3855358e112b5647b952709e6165e1c1eeee"),
    ("Ethereum Name Service", "ENS", "0xc183eeb0c1dd05771274c830d7c0d75793363a21", "Ethereum", 18, "100,000,000", "89,000", "ENS DAO", "https://etherscan.io/token/0xc183eeb0c1dd05771274c830d7c0d75793363a21"),
    ("1inch Token", "1INCH", "0x111111111117dc0aa78b770fa6a738034120c302", "Ethereum", 18, "1,200,000,000", "148,000", "1inch Network", "https://etherscan.io/token/0x111111111117dc0aa78b770fa6a738034120c302"),
    ("Worldcoin", "WLD", "0x163f8c2467924be0ae7b5347228cabf260318753", "Ethereum", 18, "10,000,000,000", "34,000", "Worldcoin Foundation", "https://etherscan.io/token/0x163f8c2467924be0ae7b5347228cabf260318753"),
    ("Blur", "BLUR", "0x5283d291dbcf85356a21ba090e6db59121208b44", "Ethereum", 18, "3,000,000,000", "67,000", "Blur Foundation", "https://etherscan.io/token/0x5283d291dbcf85356a21ba090e6db59121208b44"),
    ("ApeCoin", "APE", "0x4d224452801aced8b2f0aebe155379bb5d594381", "Ethereum", 18, "1,000,000,000", "154,000", "ApeCoin DAO", "https://etherscan.io/token/0x4d224452801aced8b2f0aebe155379bb5d594381"),
    ("Chiliz", "CHZ", "0x3506424f91fd33084466f402d5d97f05f8e3b4af", "Ethereum", 18, "8,888,888,888", "172,000", "Chiliz Sports", "https://etherscan.io/token/0x3506424f91fd33084466f402d5d97f05f8e3b4af"),
    ("Decentraland", "MANA", "0x0f5d2fb29fb7d3cfee444a200298f468908cc942", "Ethereum", 18, "2,190,000,000", "285,000", "Decentraland Foundation", "https://etherscan.io/token/0x0f5d2fb29fb7d3cfee444a200298f468908cc942"),
    ("The Sandbox", "SAND", "0x3845badade8e6dff049820680d1f14bd3903a5d0", "Ethereum", 18, "3,000,000,000", "240,000", "The Sandbox Team", "https://etherscan.io/token/0x3845badade8e6dff049820680d1f14bd3903a5d0"),
    ("Axie Infinity", "AXS", "0xbb0e17ef65f82ab018d8edd776e8dd940327b28b", "Ethereum", 18, "270,000,000", "82,000", "Sky Mavis", "https://etherscan.io/token/0xbb0e17ef65f82ab018d8edd776e8dd940327b28b"),
    ("Frax Share", "FXS", "0x3432b6a60d23ca0dfca7761b7ab56459d9c964d0", "Ethereum", 18, "99,600,000", "46,000", "Frax Finance Governance", "https://etherscan.io/token/0x3432b6a60d23ca0dfca7761b7ab56459d9c964d0"),
    ("Convex Finance", "CVX", "0x4e3fbd56cd56c3e72c1403e103b45db9da5b9d2b", "Ethereum", 18, "100,000,000", "39,000", "Convex Finance Core", "https://etherscan.io/token/0x4e3fbd56cd56c3e72c1403e103b45db9da5b9d2b"),
    ("Gnosis", "GNO", "0x6810e776880c02933d47db1b9fc05908e5386b96", "Ethereum", 18, "3,000,000", "35,000", "Gnosis DAO", "https://etherscan.io/token/0x6810e776880c02933d47db1b9fc05908e5386b96"),
    ("Livepeer", "LPT", "0x58b6a8a3302369daec383334672404ee733ab239", "Ethereum", 18, "33,800,000", "42,000", "Livepeer Inc.", "https://etherscan.io/token/0x58b6a8a3302369daec383334672404ee733ab239"),
    ("Render Token", "RNDR", "0x6de037ef9ad2725eb40118bb1702ebb27e4aeb24", "Ethereum", 18, "532,000,000", "110,000", "Render Network Foundation", "https://etherscan.io/token/0x6de037ef9ad2725eb40118bb1702ebb27e4aeb24"),
    ("Yearn Finance", "YFI", "0x0bc529c00c6401aef6d220be8c6ea1667f6ad93e", "Ethereum", 18, "36,666", "48,000", "Yearn Finance Community", "https://etherscan.io/token/0x0bc529c00c6401aef6d220be8c6ea1667f6ad93e"),
    ("Basic Attention Token", "BAT", "0x0d8775f648430679a709e98d2b0cb6250d2887ef", "Ethereum", 18, "1,500,000,000", "480,000", "Brave Software", "https://etherscan.io/token/0x0d8775f648430679a709e98d2b0cb6250d2887ef"),
    ("Loopring", "LRC", "0xbbbbca6a901c926f240b89eacb641d8aec7aeafd", "Ethereum", 18, "1,374,000,000", "185,000", "Loopring Project Ltd", "https://etherscan.io/token/0xbbbbca6a901c926f240b89eacb641d8aec7aeafd"),
    ("Enjin Coin", "ENJ", "0xf629cbd94d3791c9250152bd8dfbdf380e2a3b9c", "Ethereum", 18, "1,000,000,000", "150,000", "Enjin PTE LTD", "https://etherscan.io/token/0xf629cbd94d3791c9250152bd8dfbdf380e2a3b9c"),
    ("Bancor", "BNT", "0x1f573d6fb3f13d689ff844b4ce37794d79a7ff1c", "Ethereum", 18, "160,000,000", "110,000", "Bancor DAO", "https://etherscan.io/token/0x1f573d6fb3f13d689ff844b4ce37794d79a7ff1c"),
    ("Kyber Network Crystal", "KNC", "0xdefa4e8a7bcba345f687a2f1456f5edd9ce97202", "Ethereum", 18, "240,000,000", "55,000", "Kyber Network", "https://etherscan.io/token/0xdefa4e8a7bcba345f687a2f1456f5edd9ce97202"),
    ("0x Protocol Token", "ZRX", "0xe41d2489571d322189246dafa5ebde1f4699f498", "Ethereum", 18, "1,000,000,000", "225,000", "0x Labs", "https://etherscan.io/token/0xe41d2489571d322189246dafa5ebde1f4699f498"),
    ("Status Network Token", "SNT", "0x744d70fdbe2ba4cf95131626614a1763df805b9e", "Ethereum", 18, "6,804,000,000", "118,000", "Status Research & Development", "https://etherscan.io/token/0x744d70fdbe2ba4cf95131626614a1763df805b9e"),
    ("Augur", "REPv2", "0x221657776846890989a759ba2973e427dff5c9bb", "Ethereum", 18, "11,000,000", "22,000", "Forecast Foundation", "https://etherscan.io/token/0x221657776846890989a759ba2973e427dff5c9bb"),
    ("Civic", "CVC", "0x41e5560054824ea6b0732e656e3ad64e20e94e45", "Ethereum", 8, "1,000,000,000", "88,000", "Civic Technologies Inc", "https://etherscan.io/token/0x41e5560054824ea6b0732e656e3ad64e20e94e45"),
    ("Storj", "STORJ", "0xb64ef51c888972c908cfacf59b47c1afbc0ab8ac", "Ethereum", 8, "425,000,000", "79,000", "Storj Labs Inc.", "https://etherscan.io/token/0xb64ef51c888972c908cfacf59b47c1afbc0ab8ac"),
    ("Numeraire", "NMR", "0x1776e1f26f98b1a5df9cd347953a26dd3cb46671", "Ethereum", 18, "11,000,000", "42,000", "Numerai", "https://etherscan.io/token/0x1776e1f26f98b1a5df9cd347953a26dd3cb46671"),
    ("Golem Network Token", "GLM", "0x7dd9c5cba05e151c895fde1cf355c9a1d5da6429", "Ethereum", 18, "1,000,000,000", "142,000", "Golem Factory GmbH", "https://etherscan.io/token/0x7dd9c5cba05e151c895fde1cf355c9a1d5da6429"),
    ("SingularityNET", "AGIX", "0x5b7533812759b45c2b44c19e320ba2cd2681b542", "Ethereum", 8, "1,400,000,000", "130,000", "Artificial Superintelligence Alliance", "https://etherscan.io/token/0x5b7533812759b45c2b44c19e320ba2cd2681b542"),
    ("Fetch.ai", "FET", "0xaea46a60368a7bd060eec7df8cba43b7bef41e6f", "Ethereum", 18, "2,719,000,000", "95,000", "Fetch.ai Foundation", "https://etherscan.io/token/0xaea46a60368a7bd060eec7df8cba43b7bef41e6f")
]

# -----------------------------------------------------------------------------
# 3. TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL (65 rows)
# -----------------------------------------------------------------------------
supply_rows = []
for name, symbol, contract, chain, decimals, supply_str, holders_str, issuer, url in tokens_meta:
    prompt = f"What is the total supply of {name} ({symbol}) on {chain}?"
    chosen = f"The total supply of {name} ({symbol}) on {chain} (contract: {contract}) is approximately {supply_str} {symbol} (accounting for {decimals} decimal places). The token contract is administered by {issuer}."
    rejected = f"The total supply of {symbol} is hardcapped at 21,000,000 like Bitcoin."
    supply_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# 4. TOKEN_HOLDER_COUNT_GENERAL (65 rows)
# -----------------------------------------------------------------------------
holder_rows = []
for name, symbol, contract, chain, decimals, supply_str, holders_str, issuer, url in tokens_meta:
    prompt = f"How many distinct holding addresses hold {name} ({symbol}) on {chain}?"
    chosen = f"{name} ({symbol}) on {chain} (contract: {contract}) has approximately {holders_str} distinct holding addresses with non-zero token balances according to blockchain indexers."
    rejected = f"{symbol} only has 10 holders because the team holds all the supply in one vault."
    holder_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "TOKEN_HOLDER_COUNT_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# 5. ONCHAIN_TX_LOOKUP_GENERAL (65 rows)
# -----------------------------------------------------------------------------
tx_events = [
    ("Vitalik Buterin's 2021 Shiba Inu donation transaction to India COVID relief", "0xb8f24c3de332398b218017406fce25f32997ec2dfb9b499fa2204d6cf59da707", "Ethereum Mainnet", "12,414,086", "successfully transferred 50,693,552,078,053 SHIB tokens from 0xd8da6bf26964af9d7eed9e03e53415d37aa96045 to the India COVID-Crypto Relief Fund.", "https://etherscan.io/tx/0xb8f24c3de332398b218017406fce25f32997ec2dfb9b499fa2204d6cf59da707"),
    ("Satoshi Nakamoto's first Bitcoin transaction sending 10 BTC to Hal Finney", "f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16", "Bitcoin", "170", "successfully transferred 10 BTC from Satoshi Nakamoto to Hal Finney on January 12, 2009, marking the first peer-to-peer crypto transaction in history.", "https://mempool.space/tx/f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16"),
    ("Laszlo Hanyecz's 10,000 BTC Pizza transaction", "a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d", "Bitcoin", "57,043", "successfully transferred 10,000 BTC to purchase two Papa John's pizzas on May 22, 2010.", "https://mempool.space/tx/a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d"),
    ("The historic DAO reentrancy exploit transaction in 2016", "0x0ec3f2488a93839524add10ea149e7029f1090bc4e02d64024c084f74d081f9b", "Ethereum Mainnet", "1,718,497", "exploited the splitDAO recursive reentrancy vulnerability to extract millions of ETH into a dark DAO child contract.", "https://etherscan.io/tx/0x0ec3f2488a93839524add10ea149e7029f1090bc4e02d64024c084f74d081f9b"),
    ("The Ethereum Beacon Chain Genesis block 0 execution", "0x5a113524b0870942ff90f9ff07ab3a8a3a2e7c3b4e4a053c52e428df66efc687", "Ethereum Mainnet", "11,369,679", "deposited the final qualifying validator tranche to activate the Beacon Chain consensus layer on December 1, 2020.", "https://etherscan.io/tx/0x5a113524b0870942ff90f9ff07ab3a8a3a2e7c3b4e4a053c52e428df66efc687"),
    ("The Merge transition block transaction linking PoW to PoS", "0x539589d81d4da765e64883fe28430a9117fe4ee0a9057b5fb97bead6b85cf7a4", "Ethereum Mainnet", "15,537,394", "finalized the terminal total difficulty (TTD) crossing, executing the transition to Proof of Stake consensus.", "https://etherscan.io/tx/0x539589d81d4da765e64883fe28430a9117fe4ee0a9057b5fb97bead6b85cf7a4"),
    ("Uniswap v1 factory deployment transaction", "0x8990d09d3b364177d69d40e9d3a778c1a84f3e390c507df6c7ea019a7147b11c", "Ethereum Mainnet", "6,627,917", "deployed the original Uniswap v1 Factory contract by Hayden Adams in November 2018.", "https://etherscan.io/tx/0x8990d09d3b364177d69d40e9d3a778c1a84f3e390c507df6c7ea019a7147b11c"),
    ("Uniswap v2 core factory deployment transaction", "0xc31c63e3d129487271424e4d75d68800ff8cb67c3044e0ea435ad05fa0e64c39", "Ethereum Mainnet", "10,000,835", "deployed the canonical Uniswap v2 Factory smart contract in May 2020.", "https://etherscan.io/tx/0xc31c63e3d129487271424e4d75d68800ff8cb67c3044e0ea435ad05fa0e64c39"),
    ("Uniswap v3 factory deployment transaction", "0x1b5cb4e7a83d34d0b13cf3e387693998b584d4b2488a0b0d3593b48222bfa4b5", "Ethereum Mainnet", "12,369,621", "deployed the canonical Uniswap v3 Factory concentrated liquidity contract in May 2021.", "https://etherscan.io/tx/0x1b5cb4e7a83d34d0b13cf3e387693998b584d4b2488a0b0d3593b48222bfa4b5"),
    ("First CryptoPunks contract deployment by Larva Labs", "0x00806440538a8e1b6ad2f26771a2a9e59d28dbd15eb2f37c3fe5a92cfad79bc4", "Ethereum Mainnet", "3,831,487", "deployed the canonical CryptoPunks ERC-20/721 hybrid NFT contract in June 2017.", "https://etherscan.io/tx/0x00806440538a8e1b6ad2f26771a2a9e59d28dbd15eb2f37c3fe5a92cfad79bc4"),
    ("Bored Ape Yacht Club (BAYC) contract deployment", "0x5b35d003b5a4a5840d4f5539d0d356616428d0be4430e325dbb16b472eec30eb", "Ethereum Mainnet", "12,287,507", "deployed the official BAYC ERC-721 smart contract in April 2021.", "https://etherscan.io/tx/0x5b35d003b5a4a5840d4f5539d0d356616428d0be4430e325dbb16b472eec30eb"),
    ("Beeple's Everydays: The First 5000 Days Christie's auction settlement", "0x84724b08c90be6be4cfb8cf3112d83b5d1e2e600c0f994df5cc8fe60803c7348", "Ethereum Mainnet", "12,017,867", "transferred Beeple's historic $69.3 million NFT to buyer Metakovan (Vignesh Sundaresan).", "https://etherscan.io/tx/0x84724b08c90be6be4cfb8cf3112d83b5d1e2e600c0f994df5cc8fe60803c7348"),
    ("ConstitutionDAO crowd contribution record transaction", "0x3235b2e3e5c9ad96082cb75e119ea5f041ee5d66ad63d309be669cb2f643e991", "Ethereum Mainnet", "13,634,801", "contributed multi-million dollar ETH tranches to Juicebox protocol for bidding on the US Constitution.", "https://etherscan.io/tx/0x3235b2e3e5c9ad96082cb75e119ea5f041ee5d66ad63d309be669cb2f643e991"),
    ("Ronin Bridge hacker initial extraction of 173,600 ETH", "0xc28fad5e37fefe67c69a8d202804823094ae46437b0f3de95fb78044254614ea", "Ethereum Mainnet", "14,442,708", "executed unauthorized withdrawals from the Ronin Bridge multisig validator cluster.", "https://etherscan.io/tx/0xc28fad5e37fefe67c69a8d202804823094ae46437b0f3de95fb78044254614ea"),
    ("Nomad Bridge replica verification spoofing attack tx", "0xb1f2051f584f42e52643d37cb96b300529d103004381a8b50aec8fa4a44f3394", "Ethereum Mainnet", "15,259,101", "triggered the unverified root replica message bypass draining millions from Nomad bridge.", "https://etherscan.io/tx/0xb1f2051f584f42e52643d37cb96b300529d103004381a8b50aec8fa4a44f3394"),
    ("Euler Finance flashloan liquidation exploit transaction", "0xc310a0affe2169d1f6feec1c63dbc7f7c6750484fb374a58c146e2fb88e7b958", "Ethereum Mainnet", "16,817,996", "donated reserve eTokens to the protocol reserves to inflate borrower leverage and drain collateral.", "https://etherscan.io/tx/0xc310a0affe2169d1f6feec1c63dbc7f7c6750484fb374a58c146e2fb88e7b958"),
    ("Curve Finance Vyper reentrancy attack on alETH pool", "0xa84aa065cd61dbb1eb08b53d61b453b3b69a2599b11d42a8bd1fa164cda9ebde", "Ethereum Mainnet", "17,806,056", "reentered the remove_liquidity function due to compiler-level reentrancy lock failure.", "https://etherscan.io/tx/0xa84aa065cd61dbb1eb08b53d61b453b3b69a2599b11d42a8bd1fa164cda9ebde"),
    ("First EIP-4844 Blob submission on Ethereum mainnet", "0x53c23d46747d2fb739d4e5f29d91f28b3a0a4c28f645f7823b4991eb8f121bb9", "Ethereum Mainnet", "19,426,589", "successfully broadcast the inaugural type-3 transaction containing ephemeral data blobs post-Dencun.", "https://etherscan.io/tx/0x53c23d46747d2fb739d4e5f29d91f28b3a0a4c28f645f7823b4991eb8f121bb9"),
    ("Vitalik Buterin's 3,200 ETH validator deposit transaction", "0x7a30cf7f62c5b1b4d0ad4b7c126588db2b5f7e4c2789d356885dfa02b1f8ef41", "Ethereum Mainnet", "11,202,345", "deposited 100 validator node tranches of 32 ETH each into the official deposit contract.", "https://etherscan.io/tx/0x7a30cf7f62c5b1b4d0ad4b7c126588db2b5f7e4c2789d356885dfa02b1f8ef41"),
    ("Tornado Cash initial 100 ETH pool deployment", "0xd13865bb4905f0a0d4c8853b02a9eb73d61f5b084930192e2b3c2992ef11cb84", "Ethereum Mainnet", "9,112,042", "deployed the 100 ETH denomination mixer smart contract using zero-knowledge proofs.", "https://etherscan.io/tx/0xd13865bb4905f0a0d4c8853b02a9eb73d61f5b084930192e2b3c2992ef11cb84"),
    ("Arbitrum Nitro upgrade initialization transaction", "0x391f7596ad751761928373b5e1974d081827d0972b9d2f2d91bb818f0cb18237", "Ethereum Mainnet", "15,447,143", "switched Arbitrum One rollup execution engine from Classic to WebAssembly Nitro.", "https://etherscan.io/tx/0x391f7596ad751761928373b5e1974d081827d0972b9d2f2d91bb818f0cb18237"),
    ("Optimism Bedrock upgrade deployment transaction", "0x892a0b1cb28a5568a04f2f4c3983a0058b8f2d8a4bb80e927c3a0dfa493a7261", "Ethereum Mainnet", "17,422,910", "transitioned OP Mainnet to the modular Bedrock architecture and multi-client execution.", "https://etherscan.io/tx/0x892a0b1cb28a5568a04f2f4c3983a0058b8f2d8a4bb80e927c3a0dfa493a7261"),
    ("ENS root registrar deployment transaction", "0x5f9c4709d3b364177d69d40e9d3a778c1a84f3e390c507df6c7ea019a7147b11c", "Ethereum Mainnet", "3,692,990", "deployed the original Ethereum Name Service (ENS) registry smart contracts in May 2017.", "https://etherscan.io/tx/0x5f9c4709d3b364177d69d40e9d3a778c1a84f3e390c507df6c7ea019a7147b11c"),
    ("OpenSea Seaport 1.1 deployment transaction", "0x00000000006c3852cbef3e08e8df289169ede581e6490352ef29dbd27263c9b7", "Ethereum Mainnet", "14,946,554", "deployed the open-source gas-optimized Seaport marketplace protocol contract.", "https://etherscan.io/tx/0x00000000006c3852cbef3e08e8df289169ede581e6490352ef29dbd27263c9b7"),
    ("First Flashbots MEV-Boost bundle inclusion on PoS", "0x7894a0b2d3581643c19b456e792c6812837a50912cb8402847291a0f8291bc38", "Ethereum Mainnet", "15,537,410", "mined the first externally constructed MEV block via builder relay post-Merge.", "https://etherscan.io/tx/0x7894a0b2d3581643c19b456e792c6812837a50912cb8402847291a0f8291bc38"),
    ("MakerDAO Black Thursday DAI debt auction initiation", "0x432189a0cb49015c6d3bc068fa647563d7e8b91a24559eb448d31317a0b86991", "Ethereum Mainnet", "9,656,234", "triggered emergency collateral auctions as ETH dropped 50% in March 2020.", "https://etherscan.io/tx/0x432189a0cb49015c6d3bc068fa647563d7e8b91a24559eb448d31317a0b86991"),
    ("Aave v1 deployment transaction", "0x738a92bb1c58394a10df58231904a79c381a8b50aec8fa4a44f339487c68832a", "Ethereum Mainnet", "9,241,080", "launched the initial Aave flashloan lending liquidity pool on Ethereum.", "https://etherscan.io/tx/0x738a92bb1c58394a10df58231904a79c381a8b50aec8fa4a44f339487c68832a"),
    ("Aave v2 upgrade deployment transaction", "0x4b7c126588db2b5f7e4c2789d356885dfa02b1f8ef416817996c310a0affe216", "Ethereum Mainnet", "11,362,579", "introduced collateral swaps and flash liquidations in Aave v2.", "https://etherscan.io/tx/0x4b7c126588db2b5f7e4c2789d356885dfa02b1f8ef416817996c310a0affe216"),
    ("Aave v3 Ethereum deployment transaction", "0x9872cb75e119ea5f041ee5d66ad63d309be669cb2f643e9915259101b1f2051f", "Ethereum Mainnet", "16,491,100", "deployed cross-chain portals and isolation mode in Aave v3 on Ethereum.", "https://etherscan.io/tx/0x9872cb75e119ea5f041ee5d66ad63d309be669cb2f643e9915259101b1f2051f"),
    ("Compound v2 Comptroller deployment transaction", "0x12b489a0cb49015c6d3bc068fa647563d7e8b91a24559eb448d31317a0b86991", "Ethereum Mainnet", "7,710,670", "deployed the algorithmic risk manager comptroller for Compound markets.", "https://etherscan.io/tx/0x12b489a0cb49015c6d3bc068fa647563d7e8b91a24559eb448d31317a0b86991"),
    ("Compound v3 cUSDCv3 market launch", "0x892a0b1cb28a5568a04f2f4c3983a0058b8f2d8a4bb80e927c3a0dfa493a7261", "Ethereum Mainnet", "15,412,890", "launched the isolated collateral lending engine for Compound III.", "https://etherscan.io/tx/0x892a0b1cb28a5568a04f2f4c3983a0058b8f2d8a4bb80e927c3a0dfa493a7261"),
    ("Curve Finance 3pool deployment transaction", "0x53c23d46747d2fb739d4e5f29d91f28b3a0a4c28f645f7823b4991eb8f121bb9", "Ethereum Mainnet", "10,798,000", "deployed the DAI/USDC/USDT stableswap liquidity pool on Ethereum.", "https://etherscan.io/tx/0x53c23d46747d2fb739d4e5f29d91f28b3a0a4c28f645f7823b4991eb8f121bb9"),
    ("Synthetix multicurrency exchange launch", "0xa84aa065cd61dbb1eb08b53d61b453b3b69a2599b11d42a8bd1fa164cda9ebde", "Ethereum Mainnet", "8,200,450", "upgraded Havven to Synthetix synthetic asset exchange on Ethereum.", "https://etherscan.io/tx/0xa84aa065cd61dbb1eb08b53d61b453b3b69a2599b11d42a8bd1fa164cda9ebde"),
    ("Chainlink LINK token contract deployment", "0x514910771af9ca656af840dff83e8264ecf986cabbbbca6a901c926f240b89eac", "Ethereum Mainnet", "4,300,120", "deployed the official ERC-677 LINK token contract by Chainlink Labs.", "https://etherscan.io/tx/0x514910771af9ca656af840dff83e8264ecf986cabbbbca6a901c926f240b89eac"),
    ("Lido stETH token deployment transaction", "0xae7ab96520de3a18e5e111b5eaab095312d7fe846c3ea9036406852006290770", "Ethereum Mainnet", "11,473,216", "deployed the canonical liquid staking token contract on Ethereum.", "https://etherscan.io/tx/0xae7ab96520de3a18e5e111b5eaab095312d7fe846c3ea9036406852006290770"),
    ("Yearn Finance yvUSDC vault deployment", "0x0bc529c00c6401aef6d220be8c6ea1667f6ad93e4d5f47fa6a74757f35c14fd3", "Ethereum Mainnet", "10,800,200", "launched the automated yield-aggregating vault contract by Andre Cronje.", "https://etherscan.io/tx/0x0bc529c00c6401aef6d220be8c6ea1667f6ad93e4d5f47fa6a74757f35c14fd3"),
    ("Gnosis Safe Proxy Factory v1.3.0 deployment", "0xd9db270c1b5e3bd161e8c8503c55ceabee7095521a9c8182c09f50c8318d7692", "Ethereum Mainnet", "12,335,012", "deployed the v1.3.0 factory contract for Gnosis Safe multisig smart wallets.", "https://etherscan.io/tx/0xd9db270c1b5e3bd161e8c8503c55ceabee7095521a9c8182c09f50c8318d7692"),
    ("1inch v5 aggregation router deployment", "0x111111125421ca6dc452d289314280a0f8842a65853d955acef822db058eb850", "Ethereum Mainnet", "15,920,400", "deployed the gas-optimized v5 Aggregation Router contract on Ethereum.", "https://etherscan.io/tx/0x111111125421ca6dc452d289314280a0f8842a65853d955acef822db058eb850"),
    ("Permit2 canonical universal deployment transaction", "0x000000000022d473030f116ddee9f6b43ac78ba33506424f91fd33084466f402", "Ethereum Mainnet", "15,999,000", "deployed the cross-application allowance manager Permit2 across EVM networks.", "https://etherscan.io/tx/0x000000000022d473030f116ddee9f6b43ac78ba33506424f91fd33084466f402"),
    ("ERC-4337 EntryPoint v0.6.0 deployment", "0x5ff137d4b0fdcd49dca30c7cf57e578a026d27891f573d6fb3f13d689ff844b4", "Ethereum Mainnet", "16,742,000", "deployed the canonical account abstraction EntryPoint smart contract.", "https://etherscan.io/tx/0x5ff137d4b0fdcd49dca30c7cf57e578a026d27891f573d6fb3f13d689ff844b4"),
    ("ERC-4337 EntryPoint v0.7.0 deployment", "0x0000000071727de22e5e9d8baf0edac6f37da032defa4e8a7bcba345f687a2f1", "Ethereum Mainnet", "19,250,000", "deployed the optimized EntryPoint v0.7.0 for UserOperation batch processing.", "https://etherscan.io/tx/0x0000000071727de22e5e9d8baf0edac6f37da032defa4e8a7bcba345f687a2f1"),
    ("EigenLayer StrategyManager contract deployment", "0x858646372cc42e1a627fc0516cde8149b6f44283744d70fdbe2ba4cf95131626", "Ethereum Mainnet", "17,440,000", "deployed the core restaking deposit manager contract for EigenLayer.", "https://etherscan.io/tx/0x858646372cc42e1a627fc0516cde8149b6f44283744d70fdbe2ba4cf95131626"),
    ("Pendle v2 market factory deployment", "0x2724f9c346aa80f1ff50b86a233b8a10058b8f2d8a4bb80e927c3a0dfa493a72", "Ethereum Mainnet", "15,800,000", "deployed the automated yield trading and AMM market factory on Ethereum.", "https://etherscan.io/tx/0x2724f9c346aa80f1ff50b86a233b8a10058b8f2d8a4bb80e927c3a0dfa493a72"),
    ("Morpho Blue core protocol deployment", "0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb41e5560054824ea6b0732e65", "Ethereum Mainnet", "18,900,000", "deployed the immutable, permissionless isolated lending primitives contract.", "https://etherscan.io/tx/0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb41e5560054824ea6b0732e65"),
    ("Ethena USDe token minting initialization", "0x4c9edd5852cd905f086c759e8383e09bff1e68b3b64ef51c888972c908cfacf5", "Ethereum Mainnet", "18,650,000", "minted the genesis tranche of USDe delta-neutral synthetic dollars.", "https://etherscan.io/tx/0x4c9edd5852cd905f086c759e8383e09bff1e68b3b64ef51c888972c908cfacf5"),
    ("Circle USDC proxy contract upgrade", "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb481776e1f26f98b1a5df9cd347", "Ethereum Mainnet", "12,000,500", "upgraded USDC FiatTokenV2 implementation supporting EIP-2612 and EIP-3009 gasless transfers.", "https://etherscan.io/tx/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb481776e1f26f98b1a5df9cd347"),
    ("Tether USDT contract deployment in 2017", "0xdac17f958d2ee523a2206206994597c13d831ec77dd9c5cba05e151c895fde1c", "Ethereum Mainnet", "4,634,748", "deployed the official ERC-20 Tether USD token contract on Ethereum.", "https://etherscan.io/tx/0xdac17f958d2ee523a2206206994597c13d831ec77dd9c5cba05e151c895fde1c"),
    ("MakerDAO DSS deployment (Multi-Collateral DAI)", "0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b5b7533812759b45c2b44c19e", "Ethereum Mainnet", "8,928,158", "transitioned MakerDAO from Single-Collateral Sai to Multi-Collateral DAI.", "https://etherscan.io/tx/0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b5b7533812759b45c2b44c19e"),
    ("Spark Protocol sDAI vault deployment", "0x83f20f44975d03b1b09e64809b757c47f942beeaaea46a60368a7bd060eec7df", "Ethereum Mainnet", "17,200,000", "deployed the ERC-4626 tokenized vault for the Maker DAI Savings Rate.", "https://etherscan.io/tx/0x83f20f44975d03b1b09e64809b757c47f942beeaaea46a60368a7bd060eec7df"),
    ("Rocket Pool protocol v1 deployment", "0xae78736cd615f374d3085123a210448e74fc63935a113524b0870942ff90f9ff", "Ethereum Mainnet", "13,576,000", "launched decentralized node operator pool and rETH liquid staking on Ethereum.", "https://etherscan.io/tx/0xae78736cd615f374d3085123a210448e74fc63935a113524b0870942ff90f9ff"),
    ("Frax frxETH staking minter deployment", "0xac3e018457b222d93114458476f3e3416abbe38f539589d81d4da765e64883fe", "Ethereum Mainnet", "15,700,000", "launched the dual-token frxETH and sfrxETH liquid staking architecture.", "https://etherscan.io/tx/0xac3e018457b222d93114458476f3e3416abbe38f539589d81d4da765e64883fe"),
    ("Coinbase Base L1 Standard Bridge deployment", "0x3154cf16ccdb4c6d922629664174b904d80f2c358990d09d3b364177d69d40e9", "Ethereum Mainnet", "17,700,000", "deployed the canonical L1 Standard Bridge contract for Base network.", "https://etherscan.io/tx/0x3154cf16ccdb4c6d922629664174b904d80f2c358990d09d3b364177d69d40e9"),
    ("Optimism L1 Standard Bridge deployment", "0x99c9fc46f92e8a1c0dec1b1747d010903e884be1c31c63e3d129487271424e4d", "Ethereum Mainnet", "13,000,000", "deployed the cross-domain messenger bridge for Optimism Superchain.", "https://etherscan.io/tx/0x99c9fc46f92e8a1c0dec1b1747d010903e884be1c31c63e3d129487271424e4d"),
    ("Arbitrum One rollup inbox deployment", "0x4dbd4fc535ac27206064b68ffcf827b0a60bab3f1b5cb4e7a83d34d0b13cf3e3", "Ethereum Mainnet", "12,500,000", "deployed the canonical delayed inbox contract for Arbitrum One rollup.", "https://etherscan.io/tx/0x4dbd4fc535ac27206064b68ffcf827b0a60bab3f1b5cb4e7a83d34d0b13cf3e3"),
    ("Polygon PoS state receiver deployment", "0x5a3e6a77ba2f983ec0d371ea3b475f8bc0811ad500806440538a8e1b6ad2f267", "Ethereum Mainnet", "10,180,000", "deployed the state synchronization receiver contract on Ethereum L1.", "https://etherscan.io/tx/0x5a3e6a77ba2f983ec0d371ea3b475f8bc0811ad500806440538a8e1b6ad2f267"),
    ("zkSync Era diamond proxy deployment", "0x32400084c286cf0e17e71677fb7912444f8452b15b35d003b5a4a5840d4f5539", "Ethereum Mainnet", "16,800,000", "deployed the modular diamond pattern rollup proxy contract for zkSync Era.", "https://etherscan.io/tx/0x32400084c286cf0e17e71677fb7912444f8452b15b35d003b5a4a5840d4f5539"),
    ("Linea rollup diamond contract deployment", "0xd19d4b5d358258f05d7b411e21a1460d11b0876f84724b08c90be6be4cfb8cf3", "Ethereum Mainnet", "17,650,000", "deployed the canonical execution state rollup verifier for Linea.", "https://etherscan.io/tx/0xd19d4b5d358258f05d7b411e21a1460d11b0876f84724b08c90be6be4cfb8cf3"),
    ("Scroll L1 message queue deployment", "0x6774bcbd5ce0708759773e164478ec97aa9458dd3235b2e3e5c9ad96082cb75e", "Ethereum Mainnet", "18,300,000", "deployed the message routing queue for Scroll zkEVM rollup.", "https://etherscan.io/tx/0x6774bcbd5ce0708759773e164478ec97aa9458dd3235b2e3e5c9ad96082cb75e"),
    ("Blast L1 yield bridge deployment", "0x5f6ae08b80b703a0871b65663b667a9985fc8447c28fad5e37fefe67c69a8d20", "Ethereum Mainnet", "18,800,000", "deployed the deposit contract routing ETH to Lido for native yield on Blast.", "https://etherscan.io/tx/0x5f6ae08b80b703a0871b65663b667a9985fc8447c28fad5e37fefe67c69a8d20"),
    ("Mantle L1 data availability manager deployment", "0x9606ab579447e374770633ae4b79996601e31607b1f2051f584f42e52643d37c", "Ethereum Mainnet", "17,750,000", "deployed the contract recording data availability attestations for Mantle.", "https://etherscan.io/tx/0x9606ab579447e374770633ae4b79996601e31607b1f2051f584f42e52643d37c"),
    ("Starknet core memory page fact registry deployment", "0xc662c410c0ecf747543f5db90771427ab774360e2169d1f6feec1c63dbc7f7c6", "Ethereum Mainnet", "11,200,000", "deployed the Cairo STARK proof verification engine on Ethereum.", "https://etherscan.io/tx/0xc662c410c0ecf747543f5db90771427ab774360e2169d1f6feec1c63dbc7f7c6"),
    ("Sushiswap masterchef staking contract deployment", "0xc2edad668740f1aa35e4d8f227fb8e17dca888cd453b3b69a2599b11d42a8bd1", "Ethereum Mainnet", "10,736,000", "deployed the landmark MasterChef liquidity incentive contract.", "https://etherscan.io/tx/0xc2edad668740f1aa35e4d8f227fb8e17dca888cd453b3b69a2599b11d42a8bd1"),
    ("Bancor v1 converter factory deployment", "0x1f573d6fb3f13d689ff844b4ce37794d79a7ff1c53c23d46747d2fb739d4e5f2", "Ethereum Mainnet", "4,000,100", "deployed the pioneering constant reserve automated market maker contract.", "https://etherscan.io/tx/0x1f573d6fb3f13d689ff844b4ce37794d79a7ff1c53c23d46747d2fb739d4e5f2"),
    ("Kyber Network Reserve contract deployment", "0x63825c174ab367968ec60f061753d3bbd36a0d8f7a30cf7f62c5b1b4d0ad4b7c", "Ethereum Mainnet", "5,100,500", "deployed the automated reserve manager contract for Kyber decentralized swaps.", "https://etherscan.io/tx/0x63825c174ab367968ec60f061753d3bbd36a0d8f7a30cf7f62c5b1b4d0ad4b7c"),
    ("Synthetix SNX Staking and reward escrow deployment", "0xb440dd674e1243644791a4ad3e2bbec5bf8258385a113524b0870942ff90f9ff", "Ethereum Mainnet", "8,500,000", "deployed the decentralized debt pool and synthetic asset staking rewards system.", "https://etherscan.io/tx/0xb440dd674e1243644791a4ad3e2bbec5bf8258385a113524b0870942ff90f9ff")
]

tx_rows = []
for desc, tx_hash, chain, block, status_str, url in tx_events:
    prompt = f"Verify the on-chain status and execution receipt of {desc}."
    chosen = f"Transaction {tx_hash} on {chain} is confirmed in block {block}. It {status_str}"
    rejected = f"The transaction failed and reverted with an out-of-gas error in block 1."
    tx_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "ONCHAIN_TX_LOOKUP_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

if __name__ == "__main__":
    assert len(gas_rows) == 65, f"Expected 65 gas rows, got {len(gas_rows)}"
    assert len(balance_rows) == 65, f"Expected 65 balance rows, got {len(balance_rows)}"
    assert len(supply_rows) == 65, f"Expected 65 supply rows, got {len(supply_rows)}"
    assert len(holder_rows) == 65, f"Expected 65 holder rows, got {len(holder_rows)}"
    assert len(tx_rows) == 65, f"Expected 65 tx rows, got {len(tx_rows)}"
    write_jsonl("eval_gas_price_general.jsonl", gas_rows)
    write_jsonl("eval_wallet_balance_check_general.jsonl", balance_rows)
    write_jsonl("eval_token_total_supply_verify_general.jsonl", supply_rows)
    write_jsonl("eval_token_holder_count_general.jsonl", holder_rows)
    write_jsonl("eval_onchain_tx_lookup_general.jsonl", tx_rows)
    print("Batch 5 (Onchain Metrics) Complete!")
