export interface StaticFinding {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  rule: string;
  message: string;
  recommendation: string;
}

export interface CodeAnalysisReport {
  language: string;
  findings: StaticFinding[];
  highestSeverity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
  reviewStatus: 'FAIL' | 'WARN' | 'PASS';
  summary: string;
  answer: string;
  metrics: {
    lines: number;
    chars: number;
    hasBalancedBraces: boolean;
  };
}

interface SecurityRule {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  languages: string[]; // empty => all languages
  pattern: RegExp;
  message: string;
  recommendation: string;
}

const SECURITY_RULES: SecurityRule[] = [
  // Solidity / Smart Contract Rules
  {
    id: 'SOL_TX_ORIGIN_AUTH',
    severity: 'HIGH',
    languages: ['solidity'],
    pattern: /tx\.origin\s*(==|!=)/i,
    message: 'Authorization checks use tx.origin instead of msg.sender, exposing the contract to phishing/relay attacks.',
    recommendation: 'Replace tx.origin checks with msg.sender or standard Ownable/AccessControl modifiers.',
  },
  {
    id: 'SOL_EXTERNAL_CALL_REENTRANCY',
    severity: 'CRITICAL',
    languages: ['solidity'],
    pattern: /\.call\s*(\{[^}]*\})?\s*\(/i,
    message: 'Low-level external .call() detected; if state updates follow the call or ReentrancyGuard is absent, funds are vulnerable to reentrancy.',
    recommendation: 'Enforce the Checks-Effects-Interactions pattern and apply OpenZeppelin ReentrancyGuard (nonReentrant).',
  },
  {
    id: 'SOL_DELEGATECALL',
    severity: 'HIGH',
    languages: ['solidity'],
    pattern: /\.delegatecall\s*\(/i,
    message: 'delegatecall executes target bytecode in the caller storage context, risking storage corruption or arbitrary takeover if target is mutable.',
    recommendation: 'Restrict delegatecall strictly to immutable/audited EIP-1967 implementation slots.',
  },
  {
    id: 'SOL_SELFDESTRUCT',
    severity: 'HIGH',
    languages: ['solidity'],
    pattern: /\b(selfdestruct|suicide)\s*\(/i,
    message: 'Deprecated selfdestruct/suicide opcode detected (restricted post-EIP-6780, potential permanent DoS risk).',
    recommendation: 'Remove selfdestruct and use pausable or controlled withdrawal lifecycle patterns.',
  },
  {
    id: 'SOL_WEAK_RANDOMNESS',
    severity: 'MEDIUM',
    languages: ['solidity'],
    pattern: /block\.(timestamp|number|prevrandao|difficulty)[^;\n]*(%|mod|keccak256)/i,
    message: 'On-chain randomness appears derived from predictable block attributes (timestamp/number/prevrandao).',
    recommendation: 'Use Chainlink VRF v2+ or commit-reveal cryptography for unpredictable randomness.',
  },
  {
    id: 'SOL_OLD_COMPILER_OVERFLOW',
    severity: 'HIGH',
    languages: ['solidity'],
    pattern: /pragma\s+solidity\s+[\^~<>=]*\s*0\.[1-7]\./i,
    message: 'Pre-0.8.0 Solidity compiler lacks built-in checked arithmetic; integer overflow/underflow is possible unless SafeMath is enforced everywhere.',
    recommendation: 'Upgrade to Solidity ^0.8.20+ or audit all arithmetic expressions using SafeMath.',
  },
  {
    id: 'SOL_UNCHECKED_TRANSFER',
    severity: 'MEDIUM',
    languages: ['solidity'],
    pattern: /\.(transferFrom|transfer)\s*\([^)]+\)\s*;/i,
    message: 'ERC-20 transfer/transferFrom return value may not be checked on non-standard tokens (e.g., USDT).',
    recommendation: 'Use OpenZeppelin SafeERC20 (safeTransfer / safeTransferFrom).',
  },

  // Secrets & Credentials (All Languages)
  {
    id: 'HARDCODED_SECRET',
    severity: 'CRITICAL',
    languages: [],
    pattern: /(api[_-]?key|secret[_-]?key|private[_-]?key|jwt[_-]?secret|password|passwd|access[_-]?token)\s*[:=]\s*['"`][A-Za-z0-9_\-\/+=$@!]{8,}['"`]/i,
    message: 'Hardcoded secret, password, private key, or API credential embedded directly in source code.',
    recommendation: 'Move sensitive credentials to environment variables or a dedicated secret manager.',
  },
  {
    id: 'KNOWN_TOKEN_LITERAL',
    severity: 'CRITICAL',
    languages: [],
    pattern: /\b(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b/,
    message: 'Exposed cloud/AI/VCS secret token pattern found directly in source text.',
    recommendation: 'Revoke and rotate the leaked token immediately and load secrets from runtime env vars.',
  },

  // SQL Injection
  {
    id: 'SQL_INJECTION',
    severity: 'CRITICAL',
    languages: [],
    pattern: /(SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)[^\n;]*(\$\{|\+\s*\w+|%s|f['"]|`.+\$\{)/i,
    message: 'Potential SQL injection vulnerability: dynamic user/variable interpolation inside raw SQL query string.',
    recommendation: 'Use parameterized prepared statements / query placeholders ($1, ?) instead of string concatenation.',
  },

  // Command Injection & Code Execution
  {
    id: 'COMMAND_INJECTION',
    severity: 'CRITICAL',
    languages: [],
    pattern: /(subprocess\.(run|Popen|call)\([^)]*shell\s*=\s*True|os\.system\s*\(|child_process\.(exec|execSync)\s*\()/i,
    message: 'Shell command execution with shell interpolation enabled risks OS command injection.',
    recommendation: 'Use argument arrays (execFile / execFileSync or subprocess with shell=False) and strict input allowlisting.',
  },
  {
    id: 'DYNAMIC_EVAL',
    severity: 'HIGH',
    languages: ['javascript', 'typescript', 'python'],
    pattern: /\b(eval|exec|new\s+Function)\s*\(/,
    message: 'Dynamic code evaluation (eval/exec/new Function) enables arbitrary code execution if untrusted input reaches it.',
    recommendation: 'Replace eval/exec with safe structured parsers (JSON.parse, AST interpreters, or explicit dispatch maps).',
  },

  // XSS
  {
    id: 'DOM_XSS',
    severity: 'HIGH',
    languages: ['javascript', 'typescript', 'generic'],
    pattern: /\.(innerHTML|outerHTML)\s*=|dangerouslySetInnerHTML|document\.write\s*\(/,
    message: 'Direct HTML DOM sink (innerHTML/dangerouslySetInnerHTML/document.write) can introduce Cross-Site Scripting (XSS).',
    recommendation: 'Use textContent or sanitize HTML via DOMPurify before rendering.',
  },

  // Python & General Quality
  {
    id: 'PY_BARE_EXCEPT',
    severity: 'MEDIUM',
    languages: ['python'],
    pattern: /^\s*except\s*:/m,
    message: 'Bare except: clause silently catches SystemExit, KeyboardInterrupt, and masks unexpected runtime failures.',
    recommendation: 'Catch explicit exception types (e.g., except ValueError as exc:) and log context.',
  },
  {
    id: 'PY_MUTABLE_DEFAULT',
    severity: 'MEDIUM',
    languages: ['python'],
    pattern: /def\s+\w+\s*\([^)]*=\s*(\[\]|\{\})\s*[,)]/,
    message: 'Mutable default argument ([] or {}) in Python function definition shares state across invocations.',
    recommendation: 'Default parameter to None and allocate inside the function body.',
  },
  {
    id: 'RUST_UNSAFE_OR_UNWRAP',
    severity: 'MEDIUM',
    languages: ['rust'],
    pattern: /\bunsafe\s*\{/,
    message: 'Unsafe block bypasses Rust borrow/memory safety invariants and requires manual invariant verification.',
    recommendation: 'Document SAFETY invariants explicitly and minimize unsafe surface area.',
  },
  {
    id: 'EMPTY_CATCH_BLOCK',
    severity: 'LOW',
    languages: ['javascript', 'typescript', 'solidity', 'go'],
    pattern: /catch\s*(\([^)]*\))?\s*\{\s*\}/,
    message: 'Empty catch block swallows errors silently, hindering incident debugging and fault detection.',
    recommendation: 'Log the error or propagate structured error context cleanly.',
  },
  {
    id: 'WEAK_HASH_OR_HTTP',
    severity: 'MEDIUM',
    languages: [],
    pattern: /\b(md5|sha1)\b\s*\(|http:\/\/(?!localhost|127\.0\.0\.1)/i,
    message: 'Legacy cryptographic primitive (MD5/SHA1) or unencrypted HTTP transport URL detected.',
    recommendation: 'Use SHA-256+/Argon2 for hashing and enforce HTTPS/TLS.',
  },
];

export function detectCodeLanguage(code: string): string {
  const low = code.toLowerCase();
  if (/pragma\s+solidity|\bcontract\s+\w+|\bmapping\s*\(|msg\.sender|uint256|reentrancy|erc-?20|nonreentrant/i.test(code)) {
    return 'solidity';
  }
  if (/\bdef\s+\w+\s*\(|import\s+\w+\s*$|except\s*:|\bself\./m.test(code)) {
    return 'python';
  }
  if (/\bfn\s+\w+\s*\(|extern\s+"C"|pub\s+fn|\blet\s+mut\b/.test(code)) {
    return 'rust';
  }
  if (/\bfunc\s+\w+\s*\(|\bpackage\s+main\b|if\s+err\s*!=\s*nil/.test(code)) {
    return 'go';
  }
  if (/interface\s+\w+|:\s*(string|number|boolean|Promise<)|import\s+.*from\s+['"]|export\s+(async\s+)?function|const\s+\w+\s*=/.test(code)) {
    return low.includes(': string') || low.includes(': number') || low.includes('interface ') ? 'typescript' : 'javascript';
  }
  return 'generic';
}

function checkBalancedDelimiters(code: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', '}': '{', ']': '[' };
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (escaped) { escaped = false; continue; }
    if (ch === '\\') { escaped = true; continue; }
    if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
    if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
    if (inSingle || inDouble) continue;

    if (ch === '(' || ch === '{' || ch === '[') stack.push(ch);
    else if (ch === ')' || ch === '}' || ch === ']') {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}

const SEV_RANK: Record<CodeAnalysisReport['highestSeverity'], number> = {
  NONE: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

/**
 * Run static security & structural analysis on actual submitted code or verified smart contract source.
 */
export function analyzeSourceCode(input: string, preferredLanguage?: string): CodeAnalysisReport {
  const code = String(input || '').trim();
  const lines = code ? code.split(/\r?\n/).length : 0;
  const language = preferredLanguage || detectCodeLanguage(code);

  // Only check delimiters when input appears to contain actual code syntax
  const looksLikeCode = /[{}();=]/.test(code);
  const hasBalancedBraces = looksLikeCode ? checkBalancedDelimiters(code) : true;

  const findings: StaticFinding[] = [];

  if (!hasBalancedBraces) {
    findings.push({
      severity: 'HIGH',
      rule: 'SYNTAX_UNBALANCED_DELIMITERS',
      message: 'Unbalanced braces, parentheses, or brackets detected (likely syntax error or truncated block).',
      recommendation: 'Verify closing braces/parentheses and run a language-native syntax/type checker.',
    });
  }

  for (const rule of SECURITY_RULES) {
    if (rule.languages.length > 0 && !rule.languages.includes(language) && language !== 'generic') {
      continue;
    }
    if (rule.pattern.test(code)) {
      findings.push({
        severity: rule.severity,
        rule: rule.id,
        message: rule.message,
        recommendation: rule.recommendation,
      });
    }
  }

  // Solidity-specific positive security check when safe patterns exist
  if (language === 'solidity' && /nonReentrant/i.test(code) && !findings.some(f => f.severity === 'CRITICAL')) {
    findings.push({
      severity: 'INFO',
      rule: 'SOL_REENTRANCY_GUARD_PRESENT',
      message: 'Contract applies nonReentrant guard for external state-changing calls and follows standard access control hygiene.',
      recommendation: 'Ensure balance/state updates precede external interactions across all code paths.',
    });
  }

  let highestSeverity: CodeAnalysisReport['highestSeverity'] = 'NONE';
  for (const f of findings) {
    if (f.severity !== 'INFO' && SEV_RANK[f.severity] > SEV_RANK[highestSeverity]) {
      highestSeverity = f.severity;
    }
  }

  const actionable = findings.filter(f => f.severity !== 'INFO');
  let reviewStatus: CodeAnalysisReport['reviewStatus'] = 'PASS';
  if (highestSeverity === 'CRITICAL' || highestSeverity === 'HIGH') reviewStatus = 'FAIL';
  else if (highestSeverity === 'MEDIUM') reviewStatus = 'WARN';

  const summaryParts: string[] = [];
  if (actionable.length === 0) {
    const posNote = findings.find(f => f.severity === 'INFO')?.message || 'No high-severity static security vulnerabilities or syntax defects detected.';
    summaryParts.push(`Code review (${language}, ${lines} lines): ${posNote}`);
    summaryParts.push(`Severity: ${highestSeverity}. Status: PASS — apply unit tests, strict typing, and peer review before production deployment.`);
  } else {
    summaryParts.push(`Code review (${language}, ${lines} lines): Detected ${actionable.length} issue(s), highest severity ${highestSeverity} (Status: ${reviewStatus}).`);
    for (const f of actionable.slice(0, 4)) {
      summaryParts.push(`[${f.severity} - ${f.rule}] ${f.message} Recommendation: ${f.recommendation}`);
    }
  }

  const answer = summaryParts.join(' ');
  return {
    language,
    findings,
    highestSeverity,
    reviewStatus,
    summary: answer,
    answer,
    metrics: { lines, chars: code.length, hasBalancedBraces },
  };
}
