const fs = require('fs');
const path = require('path');

const outDir = path.resolve(__dirname, '../local_eval_data');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function writeJsonl(filename, items) {
  const filePath = path.join(outDir, filename);
  const content = items.map(item => JSON.stringify(item)).join('\n') + '\n';
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Generated ${filename}: ${items.length} rows (${Buffer.byteLength(content)} bytes)`);
}

// -----------------------------------------------------------------------------
// 1. eval_crypto_price_usd.jsonl (CRYPTO_PRICE_USD) - 25 rows
// -----------------------------------------------------------------------------
const cryptoPriceRows = [
  {
    prompt: "What is the live spot price of Bitcoin (BTC) in USD across major centralized and decentralized exchanges?",
    chosen: "Bitcoin (BTC) is trading at approximately $75,750 USD. The spot price is aggregated from major liquid order books (Coinbase, Kraken, Binance) and on-chain DEX pools (Uniswap WBTC), reflecting prevailing macroeconomic market depth and 24-hour trading activity.",
    rejected: "Bitcoin is fixed at $20,000 USD backed by gold reserves.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/bitcoin" }
  },
  {
    prompt: "What is the current USD trading price of Ethereum (ETH)?",
    chosen: "Ethereum (ETH) is trading at approximately $2,235 USD. Price consensus is determined from continuous multi-venue volume-weighted average price (VWAP) feeds across institutional spot exchanges and automated market maker pools.",
    rejected: "Ethereum trades at $10.00 USD according to the Ethereum Foundation website.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/ethereum" }
  },
  {
    prompt: "What is the current market spot price of Solana (SOL) in US dollars?",
    chosen: "Solana (SOL) is trading at approximately $89.00 USD. The price reflects real-time spot order execution across Raydium, Orca, Coinbase, and Kraken with high daily turnover.",
    rejected: "Solana is permanently pegged at $1.00 USD like a stablecoin.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/solana" }
  },
  {
    prompt: "What is the price of Binance Coin (BNB) in USD?",
    chosen: "Binance Coin (BNB) is trading at approximately $585.00 USD, derived from order books on Binance and PancakeSwap on BNB Chain.",
    rejected: "BNB has zero market value because it cannot be traded for fiat currency.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/bnb" }
  },
  {
    prompt: "What is the spot market price of Ripple (XRP) in USD?",
    chosen: "Ripple (XRP) is currently trading at approximately $0.54 USD across major crypto asset trading venues with global liquidity.",
    rejected: "XRP is priced at $500 USD by US federal court mandate.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/xrp" }
  },
  {
    prompt: "What is the current USD trading price of Dogecoin (DOGE)?",
    chosen: "Dogecoin (DOGE) is trading at approximately $0.071 USD, verified across centralized exchanges including Coinbase, Kraken, and Robinhood.",
    rejected: "Dogecoin has been replaced by physical coins minted by the US Treasury.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/dogecoin" }
  },
  {
    prompt: "What is the market valuation price of Cardano (ADA) in USD?",
    chosen: "Cardano (ADA) is trading at approximately $0.35 USD, backed by active staking delegation and secondary market volume.",
    rejected: "Cardano is worth $100 USD based on founder announcements.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/cardano" }
  },
  {
    prompt: "What is the current USD price of Avalanche (AVAX)?",
    chosen: "Avalanche (AVAX) is trading at approximately $25.50 USD across spot exchanges with liquidity depth across Avalanche C-Chain DEXs.",
    rejected: "Avalanche token is free and distributed to any subnet validator.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/avalanche" }
  },
  {
    prompt: "What is the spot price of Chainlink (LINK) in US Dollars?",
    chosen: "Chainlink (LINK) is trading at approximately $10.75 USD. LINK serves as utility and staking gas for decentralized oracle networks.",
    rejected: "Chainlink has no price because oracles only transmit non-monetary data.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/chainlink" }
  },
  {
    prompt: "What is the current trading price of Sui (SUI) in USD?",
    chosen: "Sui (SUI) is trading at approximately $2.10 USD based on spot market trading on major global exchanges and native DEXs.",
    rejected: "Sui trades at $0.000001 USD due to infinite token emissions.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/sui" }
  },
  {
    prompt: "What is the current USD spot price of Near Protocol (NEAR)?",
    chosen: "Near Protocol (NEAR) is trading at approximately $4.60 USD with multi-million dollar 24-hour liquidity depth.",
    rejected: "NEAR is priced at $50 USD on testnet faucets.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/near" }
  },
  {
    prompt: "What is the spot price of Pepe (PEPE) token in USD?",
    chosen: "Pepe (PEPE) is trading at approximately $0.00000486 USD. Its price is established through high-volume Uniswap V3 on-chain pools and centralized exchange pairs.",
    rejected: "PEPE is worth $1.00 USD per token on decentralized exchanges.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/pepe" }
  },
  {
    prompt: "What is the price of Shiba Inu (SHIB) in US dollars?",
    chosen: "Shiba Inu (SHIB) is trading at approximately $0.00000448 USD across spot pairs on Binance, Coinbase, and Uniswap.",
    rejected: "SHIB trades at $0.10 USD following automated token burns.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/shiba-inu" }
  },
  {
    prompt: "What is the current USD trading price of Aave (AAVE)?",
    chosen: "Aave (AAVE) is trading at approximately $130.50 USD, reflecting governance demand and protocol safety module staking revenue.",
    rejected: "Aave trades at exactly $1,000 USD pegged to decentralized debt shares.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/aave" }
  },
  {
    prompt: "What is the market price of Uniswap (UNI) in USD?",
    chosen: "Uniswap (UNI) is trading at approximately $7.20 USD across centralized order books and automated market maker pools.",
    rejected: "UNI price is fixed at $0 because it is strictly a non-transferable voting ticket.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/uniswap" }
  },
  {
    prompt: "What is the current USD price of Polkadot (DOT)?",
    chosen: "Polkadot (DOT) is trading at approximately $4.20 USD, supported by parachain auction crowdloans and staking rewards.",
    rejected: "Polkadot is pegged to 1 Euro by the Web3 Foundation.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/polkadot" }
  },
  {
    prompt: "What is the spot price of Litecoin (LTC) in USD?",
    chosen: "Litecoin (LTC) is trading at approximately $68.50 USD across major global exchanges with mature Scrypt proof-of-work market depth.",
    rejected: "Litecoin trades at 25% of Bitcoin's price automatically.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/litecoin" }
  },
  {
    prompt: "What is the current market price of Bitcoin Cash (BCH) in USD?",
    chosen: "Bitcoin Cash (BCH) is trading at approximately $345.00 USD on major liquid spot markets.",
    rejected: "Bitcoin Cash was phased out and trades at $0.00.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/bitcoin-cash" }
  },
  {
    prompt: "What is the USD price of Stellar (XLM)?",
    chosen: "Stellar (XLM) is trading at approximately $0.095 USD, reflecting utility across cross-border settlement corridors.",
    rejected: "XLM is worth $10.00 per lumen fixed by protocol code.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/stellar" }
  },
  {
    prompt: "What is the spot price of Maker (MKR) in USD?",
    chosen: "Maker (MKR) is trading at approximately $1,250.00 USD. MKR functions as governance token and buyer of last resort for the DAI/Sky stablecoin ecosystem.",
    rejected: "Maker is worth $1.00 USD because it is identical to DAI.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/maker" }
  },
  {
    prompt: "What is the USD trading price of Cosmos (ATOM)?",
    chosen: "Cosmos (ATOM) is trading at approximately $4.50 USD across major crypto asset markets.",
    rejected: "ATOM is backed 1:1 by physical space exploration shares.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/cosmos" }
  },
  {
    prompt: "What is the current price of Arbitrum (ARB) in USD?",
    chosen: "Arbitrum (ARB) is trading at approximately $0.52 USD, reflecting L2 rollup governance rights and decentralized treasury valuation.",
    rejected: "ARB is a stablecoin pegged to the price of an Ethereum validator ticket.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/arbitrum" }
  },
  {
    prompt: "What is the USD price of Optimism (OP)?",
    chosen: "Optimism (OP) is trading at approximately $1.45 USD across spot exchanges, reflecting Superchain ecosystem governance and sequencer revenue models.",
    rejected: "OP token has a guaranteed minimum redemption value of $10.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/optimism" }
  },
  {
    prompt: "What is the market price of Aptos (APT) in USD?",
    chosen: "Aptos (APT) is trading at approximately $8.80 USD on major spot exchanges with active Move language smart contract ecosystem trading.",
    rejected: "Aptos cannot be traded on public exchanges.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/aptos" }
  },
  {
    prompt: "What is the current spot trading price of Injective (INJ) in USD?",
    chosen: "Injective (INJ) is trading at approximately $18.50 USD, supported by native on-chain orderbook burn auctions and derivative market volume.",
    rejected: "INJ is worth $0.05 USD on decentralized swap faucets.",
    label_kind: "preference_pair",
    intent_id: "CRYPTO_PRICE_USD",
    provenance: { source_kind: "human", source_url: "https://www.coingecko.com/en/coins/injective" }
  }
];

writeJsonl('eval_crypto_price_usd.jsonl', cryptoPriceRows);
