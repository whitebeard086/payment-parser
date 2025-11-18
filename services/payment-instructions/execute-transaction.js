const { STATUS_CODES, STATUS_MESSAGES } = require('./constants');

/**
 * Determine if transaction should execute immediately based on executeBy date
 * Uses UTC timezone and compares only the date portion
 *
 * @param {string|null} executeBy - Date string in YYYY-MM-DD format or null
 * @returns {boolean} True if should execute now, false if should be pending
 */
function shouldExecuteImmediately(executeBy) {
  // If no date specified, execute immediately
  if (!executeBy) {
    return true;
  }

  // Get current UTC date
  const now = new Date();
  const currentUtcDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );

  // Parse executeBy date as UTC
  const executeByDate = new Date(`${executeBy}T00:00:00Z`);

  // Compare: if executeBy <= current date, execute now
  return executeByDate.getTime() <= currentUtcDate.getTime();
}

/**
 * Build the accounts array for the response
 * Maintains original order from request and includes only the two accounts involved
 *
 * @param {array} accounts - Original accounts array
 * @param {string} debitAccountId - Debit account ID
 * @param {string} creditAccountId - Credit account ID
 * @param {boolean} applyChanges - Whether to apply balance changes
 * @param {number} amount - Transaction amount
 * @returns {array} Array of account objects with balance information
 */
function buildAccountsResponse(accounts, debitAccountId, creditAccountId, applyChanges, amount) {
  const result = [];

  // Iterate through accounts in original order
  for (let i = 0; i < accounts.length; i++) {
    const account = accounts[i];

    // Check if this account is involved in the transaction
    if (account.id === debitAccountId) {
      // Debit account (losing money)
      const balanceBefore = account.balance !== undefined ? account.balance : 0;
      const balanceAfter = applyChanges ? balanceBefore - amount : balanceBefore;
      const currency =
        account.currency && typeof account.currency === 'string'
          ? account.currency.toUpperCase()
          : 'UNKNOWN';

      result.push({
        id: account.id,
        balance: balanceAfter,
        balance_before: balanceBefore,
        currency,
      });
    } else if (account.id === creditAccountId) {
      // Credit account (gaining money)
      const balanceBefore = account.balance !== undefined ? account.balance : 0;
      const balanceAfter = applyChanges ? balanceBefore + amount : balanceBefore;
      const currency =
        account.currency && typeof account.currency === 'string'
          ? account.currency.toUpperCase()
          : 'UNKNOWN';

      result.push({
        id: account.id,
        balance: balanceAfter,
        balance_before: balanceBefore,
        currency,
      });
    }
  }

  return result;
}

/**
 * Execute or schedule a transaction based on validation results and execution date
 *
 * @param {object} parsedData - Parsed instruction data
 * @param {array} accounts - Array of account objects
 * @param {object} validationResult - Result from validateTransaction
 * @returns {object} Execution result with transaction details and updated accounts
 */
function executeTransaction(parsedData, accounts, validationResult) {
  // Build base response object
  const response = {
    type: parsedData.type,
    amount: parsedData.amount,
    currency: parsedData.currency,
    debit_account: parsedData.debitAccount,
    credit_account: parsedData.creditAccount,
    execute_by: parsedData.executeBy,
    status: null,
    status_reason: null,
    status_code: null,
    accounts: [],
  };

  // Handle validation failure
  if (!validationResult.isValid) {
    response.status = 'failed';
    response.status_code = validationResult.error.code;
    response.status_reason = validationResult.error.message;

    // Return accounts with unchanged balances
    response.accounts = buildAccountsResponse(
      accounts,
      parsedData.debitAccount,
      parsedData.creditAccount,
      false, // no balance changes
      0
    );

    return response;
  }

  // Validation passed - check if we should execute now or schedule for later
  const shouldExecuteNow = shouldExecuteImmediately(parsedData.executeBy);

  if (shouldExecuteNow) {
    // Execute transaction immediately
    response.status = 'successful';
    response.status_code = STATUS_CODES.AP00;
    response.status_reason = STATUS_MESSAGES.AP00;

    // Return accounts with updated balances
    response.accounts = buildAccountsResponse(
      accounts,
      parsedData.debitAccount,
      parsedData.creditAccount,
      true, // apply balance changes
      parsedData.amount
    );
  } else {
    // Schedule for future execution
    response.status = 'pending';
    response.status_code = STATUS_CODES.AP02;
    response.status_reason = STATUS_MESSAGES.AP02;

    // Return accounts with unchanged balances
    response.accounts = buildAccountsResponse(
      accounts,
      parsedData.debitAccount,
      parsedData.creditAccount,
      false, // no balance changes
      0
    );
  }

  return response;
}

module.exports = executeTransaction;
