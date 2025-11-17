// Supported currencies for payment instructions
const SUPPORTED_CURRENCIES = ['NGN', 'USD', 'GBP', 'GHS'];

// Status codes for transaction processing
const STATUS_CODES = {
  // Amount validation
  AM01: 'AM01',
  
  // Currency validation
  CU01: 'CU01',
  CU02: 'CU02',
  
  // Account validation
  AC01: 'AC01',
  AC02: 'AC02',
  AC03: 'AC03',
  AC04: 'AC04',
  
  // Date validation
  DT01: 'DT01',
  
  // Syntax/parsing errors
  SY01: 'SY01',
  SY02: 'SY02',
  SY03: 'SY03',
  
  // Success codes
  AP00: 'AP00',
  AP02: 'AP02',
};

// Human-readable status messages
const STATUS_MESSAGES = {
  AM01: 'Amount must be a positive integer',
  CU01: 'Account currency mismatch',
  CU02: 'Unsupported currency. Only NGN, USD, GBP, and GHS are supported',
  AC01: 'Insufficient funds in debit account',
  AC02: 'Debit and credit accounts cannot be the same',
  AC03: 'Account not found',
  AC04: 'Invalid account ID format',
  DT01: 'Invalid date format. Expected YYYY-MM-DD',
  SY01: 'Missing required keyword',
  SY02: 'Invalid keyword order',
  SY03: 'Malformed instruction: unable to parse keywords',
  AP00: 'Transaction executed successfully',
  AP02: 'Transaction scheduled for future execution',
};

// Transaction types
const TRANSACTION_TYPES = {
  DEBIT: 'DEBIT',
  CREDIT: 'CREDIT',
};

// Instruction keywords
const KEYWORDS = {
  DEBIT: 'DEBIT',
  CREDIT: 'CREDIT',
  FROM: 'FROM',
  TO: 'TO',
  FOR: 'FOR',
  ACCOUNT: 'ACCOUNT',
  ON: 'ON',
};

module.exports = {
  SUPPORTED_CURRENCIES,
  STATUS_CODES,
  STATUS_MESSAGES,
  TRANSACTION_TYPES,
  KEYWORDS,
};

