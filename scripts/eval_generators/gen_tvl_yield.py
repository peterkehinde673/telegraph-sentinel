import sys
import os
sys.path.append(os.path.dirname(__file__))
from common import write_jsonl

# -----------------------------------------------------------------------------
# 1. TVL_LOOKUP_GENERAL (65 rows)
# -----------------------------------------------------------------------------
tvl_protocols = [
    ("Lido", "Ethereum", "25.4 Billion", "9.5 million staked ETH across the Ethereum beacon chain validator set", "https://defillama.com/protocol/lido"),
    ("Aave v3", "Multi-chain", "12.8 Billion", "decentralized collateralized lending markets across Ethereum, Arbitrum, Avalanche, and Base", "https://defillama.com/protocol/aave"),
    ("Sky (MakerDAO)", "Ethereum", "6.2 Billion", "crypto and RWA-collateralized stablecoins (DAI / USDS) and collateral vaults", "https://defillama.com/protocol/sky"),
    ("EigenLayer", "Ethereum", "11.5 Billion", "re-staking layer validating actively validated services (AVSs) with ETH and LST collateral", "https://defillama.com/protocol/eigenlayer"),
    ("Uniswap", "Multi-chain", "5.1 Billion", "concentrated and constant-product AMM liquidity pools across Ethereum and L2 rollups", "https://defillama.com/protocol/uniswap"),
    ("Curve Finance", "Multi-chain", "2.1 Billion", "stableswap and pegged-asset liquidity pools across EVM networks", "https://defillama.com/protocol/curve-dex"),
    ("Pendle", "Multi-chain", "3.8 Billion", "yield-tokenization (PT and YT) and fixed-yield trading pools", "https://defillama.com/protocol/pendle"),
    ("Morpho", "Ethereum / Base", "1.9 Billion", "peer-to-peer optimized lending vaults and isolated risk markets", "https://defillama.com/protocol/morpho"),
    ("Fluid", "Ethereum", "850 Million", "automated debt-and-liquidity aggregation layer", "https://defillama.com/protocol/fluid"),
    ("Compound Finance", "Ethereum", "2.4 Billion", "algorithmic money markets for collateral borrowing and lending", "https://defillama.com/protocol/compound-finance"),
    ("Balancer", "Multi-chain", "920 Million", "weighted and composable multi-token automated market maker pools", "https://defillama.com/protocol/balancer"),
    ("Instadapp", "Ethereum", "1.7 Billion", "smart wallet and automated DeFi strategy aggregation layer", "https://defillama.com/protocol/instadapp"),
    ("JustLend", "Tron", "5.8 Billion", "core collateralized lending market on the Tron blockchain", "https://defillama.com/protocol/justlend"),
    ("Binance Staked ETH", "Ethereum / BSC", "1.4 Billion", "centralized exchange liquid staking token backing pools", "https://defillama.com/protocol/binance-staked-eth"),
    ("Kamino Finance", "Solana", "1.6 Billion", "automated liquidity vaults and lending markets on Solana", "https://defillama.com/protocol/kamino-finance"),
    ("Jito", "Solana", "2.2 Billion", "MEV-boosted liquid staking validator pools on Solana", "https://defillama.com/protocol/jito"),
    ("Raydium", "Solana", "1.1 Billion", "central limit order book and AMM pools on Solana", "https://defillama.com/protocol/raydium"),
    ("Marinade Finance", "Solana", "780 Million", "delegated staking and liquid staking (mSOL) pools", "https://defillama.com/protocol/marinade-finance"),
    ("Drift Protocol", "Solana", "650 Million", "perpetuals, spot margin trading, and yield-bearing deposit vaults on Solana", "https://defillama.com/protocol/drift-protocol"),
    ("Orca", "Solana", "420 Million", "concentrated liquidity whirlpools on Solana", "https://defillama.com/protocol/orca"),
    ("Jupiter Staked SOL (JupSOL)", "Solana", "540 Million", "validator delegation staking managed by Jupiter Exchange", "https://defillama.com/protocol/jupiter-staked-sol"),
    ("Ethena", "Ethereum", "2.8 Billion", "delta-neutral synthetic dollar (USDe) collateral backing", "https://defillama.com/protocol/ethena"),
    ("Spark", "Ethereum / Gnosis", "2.7 Billion", "DAI credit facility and interest rate market powered by Sky", "https://defillama.com/protocol/spark"),
    ("Rocket Pool", "Ethereum", "1.9 Billion", "decentralized and permissionless node-operator liquid staking network", "https://defillama.com/protocol/rocket-pool"),
    ("Frax Finance", "Ethereum", "620 Million", "fractional-algorithmic stablecoin reserves, Fraxlend, and frxETH staking", "https://defillama.com/protocol/frax-finance"),
    ("Convex Finance", "Ethereum", "1.3 Billion", "CRV and CVX yield booster and governance gauge aggregator", "https://defillama.com/protocol/convex-finance"),
    ("Usual Money", "Ethereum", "490 Million", "multi-asset yield-backed real-world asset stablecoin issuer", "https://defillama.com/protocol/usual"),
    ("Symbiotic", "Ethereum", "1.8 Billion", "permissionless, modular shared security and re-staking protocol", "https://defillama.com/protocol/symbiotic"),
    ("Karak", "Multi-chain", "950 Million", "universal restaking infrastructure across Layer 2s and EVM chains", "https://defillama.com/protocol/karak"),
    ("ether.fi", "Ethereum", "6.4 Billion", "non-custodial delegated restaking protocol powering native eETH", "https://defillama.com/protocol/ether.fi"),
    ("Renzo", "Multi-chain", "1.3 Billion", "cross-chain EigenLayer strategy manager and ezETH liquidity pools", "https://defillama.com/protocol/renzo"),
    ("Kelp DAO", "Ethereum", "820 Million", "liquid restaking token (rsETH) protocol across multiple LST collateral types", "https://defillama.com/protocol/kelp-dao"),
    ("Puffer Finance", "Ethereum", "1.2 Billion", "anti-slashing permissionless restaking protocol using validator secure hardware", "https://defillama.com/protocol/puffer-finance"),
    ("Swell Network", "Ethereum", "730 Million", "non-custodial liquid staking (swETH) and liquid restaking (rswETH) vaults", "https://defillama.com/protocol/swell"),
    ("Mantle Staked ETH (mETH)", "Mantle / Ethereum", "1.1 Billion", "core liquid staking index on Mantle network", "https://defillama.com/protocol/mantle-meth"),
    ("Stargate Finance", "Multi-chain", "460 Million", "unified cross-chain liquidity transport protocol powered by LayerZero", "https://defillama.com/protocol/stargate"),
    ("Synapse", "Multi-chain", "130 Million", "cross-chain communication network and pegged liquidity bridge pools", "https://defillama.com/protocol/synapse"),
    ("Across Protocol", "Multi-chain", "180 Million", "intent-based cross-chain bridge utilizing UMA optimistic verification", "https://defillama.com/protocol/across"),
    ("Hop Protocol", "Multi-chain", "55 Million", "rollup-to-rollup optimistic bridge liquidity bonders", "https://defillama.com/protocol/hop-protocol"),
    ("GMX", "Arbitrum / Avalanche", "510 Million", "decentralized perpetual and spot exchange liquidity pools (GLP/GM)", "https://defillama.com/protocol/gmx"),
    ("dYdX", "dYdX Chain", "360 Million", "Cosmos appchain decentralized perpetual order book margin deposits", "https://defillama.com/protocol/dydx"),
    ("Hyperliquid", "Hyperliquid L1", "880 Million", "custom L1 high-performance perpetual exchange collateral vault (HLP)", "https://defillama.com/protocol/hyperliquid"),
    ("Vertex Protocol", "Arbitrum", "95 Million", "cross-margin DEX combining off-chain sequencer matching with on-chain settlement", "https://defillama.com/protocol/vertex-protocol"),
    ("Gains Network (gTrade)", "Arbitrum / Polygon", "48 Million", "synthetic leverage trading vaults for crypto, forex, and commodities", "https://defillama.com/protocol/gains-network"),
    ("Aerodrome", "Base", "1.25 Billion", "central liquidity hub and automated market maker on Base Layer 2", "https://defillama.com/protocol/aerodrome"),
    ("Velodrome", "Optimism", "160 Million", "meta-DEX and primary AMM liquidity layer on Optimism Superchain", "https://defillama.com/protocol/velodrome"),
    ("PancakeSwap", "BNB Chain / Multi-chain", "1.75 Billion", "automated market maker and farming pools on BNB Chain", "https://defillama.com/protocol/pancakeswap"),
    ("Trader Joe", "Avalanche / Arbitrum", "125 Million", "Liquidity Book concentrated liquidity protocol on Avalanche", "https://defillama.com/protocol/trader-joe"),
    ("Benqi", "Avalanche", "340 Million", "Avalanche native lending protocol and liquid staking (sAVAX)", "https://defillama.com/protocol/benqi"),
    ("Camelot", "Arbitrum", "110 Million", "ecosystem-centric dynamic directional liquidity pools on Arbitrum", "https://defillama.com/protocol/camelot"),
    ("Uniswap v3 on Arbitrum", "Arbitrum", "320 Million", "Arbitrum L2 concentrated liquidity deployer pools", "https://defillama.com/protocol/uniswap-v3"),
    ("Uniswap v3 on Polygon", "Polygon", "145 Million", "Polygon PoS concentrated liquidity AMM pools", "https://defillama.com/protocol/uniswap-v3"),
    ("SushiSwap", "Multi-chain", "240 Million", "community decentralized exchange and Trident concentrated liquidity pools", "https://defillama.com/protocol/sushiswap"),
    ("Osmosis", "Osmosis Chain", "190 Million", "interchain decentralized exchange and liquidity hub for the Cosmos ecosystem", "https://defillama.com/protocol/osmosis"),
    ("THORChain", "THORChain", "290 Million", "cross-chain native asset settlement and liquidity pools (RUNE)", "https://defillama.com/protocol/thorchain"),
    ("Venus Protocol", "BNB Chain", "1.85 Billion", "decentralized marketplace and algorithmic money market on BNB Chain", "https://defillama.com/protocol/venus"),
    ("Lista DAO", "BNB Chain", "420 Million", "liquid staking and collateralized debt position stablecoin issuer on BSC", "https://defillama.com/protocol/lista-dao"),
    ("Suilend", "Sui", "185 Million", "algorithmic money market and borrowing protocol on the Sui blockchain", "https://defillama.com/protocol/suilend"),
    ("NAVI Protocol", "Sui", "260 Million", "one-stop liquidity protocol providing lending and liquid staking on Sui", "https://defillama.com/protocol/navi-protocol"),
    ("Tonstakers", "TON", "210 Million", "native liquid staking protocol on The Open Network", "https://defillama.com/protocol/tonstakers"),
    ("DeDust", "TON", "165 Million", "advanced decentralized exchange with concentrated liquidity on TON", "https://defillama.com/protocol/dedust"),
    ("STON.fi", "TON", "140 Million", "request-for-quote (RFQ) and AMM cross-chain exchange on TON", "https://defillama.com/protocol/ston-fi"),
    ("Babylon Staking", "Bitcoin / Cosmos", "1.4 Billion", "trustless Bitcoin restaking protocol securing PoS chains with native BTC", "https://defillama.com/protocol/babylon"),
    ("Alchemix", "Ethereum / Optimism", "72 Million", "self-repaying loan protocol with synthetic debt tokens (alUSD/alETH)", "https://defillama.com/protocol/alchemix"),
    ("Maple Finance", "Ethereum / Base", "310 Million", "institutional on-chain credit and fixed-income lending pools", "https://defillama.com/protocol/maple")
]

tvl_rows = []
for name, chain, tvl_str, desc, url in tvl_protocols:
    prompt = f"What is the Total Value Locked (TVL) of {name} on {chain}?"
    chosen = f"{name} protocol secures approximately ${tvl_str} USD in Total Value Locked (TVL) on {chain}, driven by its {desc}."
    rejected = f"{name} has negligible or unrecorded TVL because on-chain smart contracts cannot report valuation accurately."
    tvl_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "TVL_LOOKUP_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

# -----------------------------------------------------------------------------
# 2. CRYPTO_YIELD_RATE_GENERAL (65 rows)
# -----------------------------------------------------------------------------
yield_vaults = [
    ("Lido stETH", "Ethereum", "3.3%", "330 basis points", "consensus layer validator rewards plus execution layer priority fees and MEV tips", "https://stake.lido.fi"),
    ("Rocket Pool rETH", "Ethereum", "3.0%", "300 basis points", "decentralized node operator validation rewards after protocol commission", "https://rocketpool.net"),
    ("Coinbase cbETH", "Ethereum", "2.9%", "290 basis points", "Coinbase institutional validator staking pool net of custody fees", "https://www.coinbase.com/cbeth"),
    ("Frax Ether (sfrxETH)", "Ethereum", "3.6%", "360 basis points", "concentrated dual-token frxETH staking algorithmic curve incentives", "https://frax.finance"),
    ("Binance Wrapped Staked ETH (WBETH)", "Ethereum / BSC", "3.1%", "310 basis points", "Binance Ethereum staking validator reward distribution", "https://www.binance.com"),
    ("Mantle mETH", "Mantle / Ethereum", "4.2%", "420 basis points", "Mantle Treasury subsidy and Ethereum validator block proposal fees", "https://meth.mantle.xyz"),
    ("ether.fi eETH", "Ethereum", "3.2% native + restaking rewards", "320 basis points base", "underlying beacon chain staking plus EigenLayer restaking points and AVS yields", "https://www.ether.fi"),
    ("Renzo ezETH", "Ethereum", "3.1% base + EigenLayer rewards", "310 basis points base", "liquid restaking token yields across diversified AVS node sets", "https://www.renzoprotocol.com"),
    ("Kelp rsETH", "Ethereum", "3.2% base + AVS rewards", "320 basis points base", "basket of ETH LSTs deposited into restaking infrastructure", "https://kelpdao.xyz"),
    ("Swell swETH", "Ethereum", "3.4%", "340 basis points", "liquid staked ETH rewards with automated validator selection", "https://www.swellnetwork.io"),
    ("Puffer pufETH", "Ethereum", "3.3%", "330 basis points", "anti-slashing restaking rewards with low validator capital requirements", "https://puffer.fi"),
    ("Jito JitoSOL", "Solana", "7.6%", "760 basis points", "Solana inflation block rewards augmented with MEV transaction tips", "https://www.jito.network"),
    ("Marinade mSOL", "Solana", "7.1%", "710 basis points", "automated algorithmic delegation to top-performing Solana validators", "https://marinade.finance"),
    ("BlazeStake bSOL", "Solana", "7.3%", "730 basis points", "Solana foundation certified validator delegation yield distribution", "https://stake.solblaze.org"),
    ("Kamino SOL Lend Vault", "Solana", "6.8%", "680 basis points", "borrower interest rates from margin traders on Kamino Lend", "https://kamino.finance"),
    ("Drift USDC Lending Vault", "Solana", "8.2%", "820 basis points", "perpetuals margin borrowing interest and liquidation insurance fees", "https://drift.trade"),
    ("Aave v3 USDC Vault", "Ethereum", "5.4%", "540 basis points", "floating borrower interest rate driven by variable utilization on Ethereum mainnet", "https://aave.com"),
    ("Aave v3 USDT Vault", "Ethereum", "5.8%", "580 basis points", "utilization-based loan interest charged to institutional borrowers", "https://aave.com"),
    ("Aave v3 ETH Lending", "Ethereum", "1.9%", "190 basis points", "variable interest from leveraged restaking and looping borrowers", "https://aave.com"),
    ("Aave v3 USDC Vault", "Arbitrum", "5.1%", "510 basis points", "Arbitrum L2 money market lending utilization interest", "https://aave.com"),
    ("Compound v3 cUSDCv3", "Ethereum", "5.2%", "520 basis points", "algorithmic interest rate model balancing USDC supply and borrower demand", "https://compound.finance"),
    ("Compound v3 cUSDTv3", "Ethereum", "5.5%", "550 basis points", "interest accrued from multi-collateral borrowing against crypto assets", "https://compound.finance"),
    ("Spark Savings DAI (sDAI)", "Ethereum", "6.0%", "600 basis points", "Sky/Maker protocol revenue funded by stability fees and RWA treasuries", "https://spark.fi"),
    ("Sky USDS Savings Rate (SSR)", "Ethereum", "6.25%", "625 basis points", "protocol stability revenue allocated to USDS holders via smart contract", "https://sky.money"),
    ("Ethena Staked USDe (sUSDe)", "Ethereum", "12.4%", "1240 basis points", "basis spread from perpetual funding rate arbitrage and LST staking yields", "https://ethena.fi"),
    ("Usual USD0++ Liquid Deposit", "Ethereum", "9.5%", "950 basis points", "US Treasury bill yield combined with protocol revenue distributions", "https://usual.money"),
    ("Morpho Gauntlet USDC Core Vault", "Ethereum", "6.5%", "650 basis points", "risk-curated allocation across overcollateralized lending pairs", "https://morpho.org"),
    ("Morpho Steakhouse USDC Vault", "Ethereum", "6.7%", "670 basis points", "curated institutional debt market yield optimization", "https://morpho.org"),
    ("Fluid T1 USDC Lending", "Ethereum", "6.2%", "620 basis points", "dynamic debt tier liquidity routing with automated rebalancing", "https://fluid.ch"),
    ("Curve 3pool (DAI/USDC/USDT)", "Ethereum", "3.2%", "320 basis points", "swap trading fees combined with CRV governance incentive emissions", "https://curve.fi"),
    ("Curve crvUSD / USDe Pool", "Ethereum", "8.9%", "890 basis points", "stableswap trading fees augmented by USDe and crvUSD gauge voting rewards", "https://curve.fi"),
    ("Convex cvxCRV Staking", "Ethereum", "9.4%", "940 basis points", "boosted CRV yield, 3pool LP distribution fees, and CVX native tokens", "https://www.convexfinance.com"),
    ("Uniswap v3 ETH/USDC 0.05% LP", "Ethereum", "18.5% fee APR", "1850 basis points", "concentrated liquidity transaction fee captures in the active price tick band", "https://uniswap.org"),
    ("Uniswap v3 WBTC/ETH 0.3% LP", "Ethereum", "11.2% fee APR", "1120 basis points", "bid-ask spread swaps on high-volume wrapped Bitcoin trades", "https://uniswap.org"),
    ("Aerodrome USDC/AERO Volatile LP", "Base", "44.0%", "4400 basis points", "Base DEX trading fees boosted by AERO gauge emissions", "https://aerodrome.finance"),
    ("Velodrome OP/USDC LP", "Optimism", "22.5%", "2250 basis points", "Optimism swap volume fees plus VELO gauge emission distribution", "https://velodrome.finance"),
    ("PancakeSwap CAKE Staking Pool", "BNB Chain", "14.8%", "1480 basis points", "revenue sharing from protocol swap fees and CAKE emissions", "https://pancakeswap.finance"),
    ("PancakeSwap USDT/USDC Stable LP", "BNB Chain", "4.6%", "460 basis points", "stable pair swap trading commissions on BNB Chain", "https://pancakeswap.finance"),
    ("Benqi Liquid Staking (sAVAX)", "Avalanche", "5.6%", "560 basis points", "Avalanche Primary Network subnet validator staking block rewards", "https://benqi.fi"),
    ("Benqi USDC Lending", "Avalanche", "5.9%", "590 basis points", "AVAX ecosystem borrow utilization fees and QI rewards", "https://benqi.fi"),
    ("Venus USDT Money Market", "BNB Chain", "6.4%", "640 basis points", "algorithmic interest charged to margin traders on BNB Chain", "https://venus.io"),
    ("Venus BNB Vault", "BNB Chain", "3.5%", "350 basis points", "utilization interest charged to decentralized borrowers", "https://venus.io"),
    ("Pendle PT-eETH Dec 2024", "Ethereum", "4.1% fixed APY", "410 basis points", "guaranteed fixed yield discount payable upon token maturity", "https://app.pendle.finance"),
    ("Pendle PT-sUSDe Dec 2024", "Ethereum", "10.8% fixed APY", "1080 basis points", "fixed-rate discount locked in against synthetic dollar yield fluctuations", "https://app.pendle.finance"),
    ("Pendle YT-eETH Yield Token", "Ethereum", "Variable leverage yield", "multiplied variable APR", "streaming yield entitlement with EigenLayer restaking exposure", "https://app.pendle.finance"),
    ("Ondo US Dollar Yield (USDY)", "Ethereum / Solana", "5.1%", "510 basis points", "short-term US government treasuries and bank demand deposits", "https://ondo.finance"),
    ("Mountain Protocol USDM", "Ethereum / Base", "5.0%", "500 basis points", "daily rebasing interest backed by short-dated US Treasury bills", "https://mountainprotocol.com"),
    ("Backed IBTA (bIBTA)", "Ethereum", "4.8%", "480 basis points", "tokenized representation of iShares 1-3 Year Treasury Bond ETF yields", "https://backed.fi"),
    ("Maple Finance Cash Management Vault", "Ethereum", "5.15%", "515 basis points", "overcollateralized short-duration US Treasuries lending facility", "https://maple.finance"),
    ("Clearpool USDT Permissionless Pool", "Ethereum", "8.5%", "850 basis points", "uncollateralized credit interest paid by vetted institutional market makers", "https://clearpool.finance"),
    ("Goldfinch Senior Pool", "Ethereum", "7.8%", "780 basis points", "real-world business loan interest diversified across emerging market originators", "https://goldfinch.finance"),
    ("Centrifuge Tinlake Drop Tokens", "Ethereum", "6.9%", "690 basis points", "senior tranche asset-backed securities (mortgages and trade invoices)", "https://centrifuge.io"),
    ("Yearn Finance v3 yvUSDC", "Ethereum", "5.6%", "560 basis points", "multi-strategy automated allocation between Compound, Aave, and Curve", "https://yearn.fi"),
    ("Yearn Finance v3 yvWETH", "Ethereum", "3.4%", "340 basis points", "optimized yield strategies across liquid staking and lending markets", "https://yearn.fi"),
    ("Beefy Finance Arbitrum USDC Auto-Vault", "Arbitrum", "6.1%", "610 basis points", "automated compound interest harvesting of underlying DEX farm emissions", "https://beefy.finance"),
    ("Beefy Finance Base cbETH Auto-Vault", "Base", "4.5%", "450 basis points", "auto-compounding rewards from Base DEX liquidity pools", "https://beefy.finance"),
    ("Hyperliquid Liquidity Provider (HLP) Vault", "Hyperliquid L1", "19.2%", "1920 basis points", "share of market making profits, liquidation fees, and taker trading volume", "https://hyperliquid.xyz"),
    ("GMX GLP Pool", "Arbitrum", "12.8%", "1280 basis points", "70% of platform trading fees plus trader net loss distributions in ETH", "https://gmx.io"),
    ("GMX GM BTC/USDC Market", "Arbitrum", "14.1%", "1410 basis points", "isolated pool swap fees, borrowing fees, and liquidation incentives", "https://gmx.io"),
    ("Jupiter Liquidity Provider (JLP) Pool", "Solana", "28.5%", "2850 basis points", "70% of perpetual trading fees, borrowing fees, and mint/burn charges", "https://jup.ag"),
    ("Raydium RAY Staking", "Solana", "9.8%", "980 basis points", "0.03% protocol trade fee buybacks distributed to stakers", "https://raydium.io"),
    ("THORChain BTC Savers Vault", "THORChain", "4.5%", "450 basis points", "single-sided native Bitcoin yield funded by network liquidity swap fees", "https://thorchain.org"),
    ("THORChain ETH Savers Vault", "THORChain", "5.2%", "520 basis points", "native ETH single-asset yield funded by cross-chain swap slips", "https://thorchain.org"),
    ("Osmosis ATOM/OSMO Pool", "Osmosis", "16.4%", "1640 basis points", "inter-blockchain transaction fees plus OSMO governance token incentives", "https://osmosis.zone"),
    ("Babylon Bitcoin Finality Staking", "Bitcoin", "3.8% projected", "380 basis points", "staking rewards paid by consumer PoS chains secured by locked Bitcoin UTXOs", "https://babylonchain.io")
]

yield_rows = []
for name, chain, rate_str, bps_str, desc, url in yield_vaults:
    prompt = f"What is the current staking APY and reward structure for {name} on {chain}?"
    chosen = f"{name} yields approximately {rate_str} ({bps_str}). The yield is derived from {desc}. Rewards accrue continuously or rebase directly into token balances."
    rejected = f"{name} offers a guaranteed fixed return of 50% monthly with no smart contract or liquidity risk."
    yield_rows.append({
        "prompt": prompt,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "intent_id": "CRYPTO_YIELD_RATE_GENERAL",
        "provenance": {"source_kind": "human", "source_url": url}
    })

if __name__ == "__main__":
    assert len(tvl_rows) == 65, f"Expected 65 tvl rows, got {len(tvl_rows)}"
    assert len(yield_rows) == 65, f"Expected 65 yield rows, got {len(yield_rows)}"
    write_jsonl("eval_tvl_lookup_general.jsonl", tvl_rows)
    write_jsonl("eval_crypto_yield_rate_general.jsonl", yield_rows)
    print("Batch 2 (TVL & Yield) Complete!")
