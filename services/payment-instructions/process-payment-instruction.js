const validator = require('@app-core/validator');
const parseInstruction = require('./parse-instruction');
const validateTransaction = require('./validate-transaction');
const executeTransaction = require('./execute-transaction');
const { STATUS_CODES, STATUS_MESSAGES } = require('./constants');

/**
 * Process a payment instruction request
 * Orchestrates parsing, validation, and execution of payment instructions
 * 
 * @param {object} serviceData - Request payload containing accounts and instruction
 * @returns {object} Transaction result with status and account updates
 */
function processPaymentInstruction(serviceData) {
  // Validate request payload structure
  const payloadSpec = validator.parse(`
    root {
      accounts is a required array
      instruction is a required string
    }
  `);

  const validatedData = validator.validate(serviceData, payloadSpec);

  // Extract accounts and instruction from validated data
  const { accounts, instruction } = validatedData;

  // Parse the instruction string
  const parsedData = parseInstruction(instruction);

  // Handle completely unparseable instructions
  if (parsedData.parseError) {
    return {
      type: null,
      amount: null,
      currency: null,
      debit_account: null,
      credit_account: null,
      execute_by: null,
      status: 'failed',
      status_reason: parsedData.parseError.message,
      status_code: parsedData.parseError.code,
      accounts: [],
    };
  }

  // Validate the parsed transaction against business rules
  const validationResult = validateTransaction(parsedData, accounts);

  // Execute or schedule the transaction
  const executionResult = executeTransaction(parsedData, accounts, validationResult);

  // Return the final response
  return executionResult;
}

module.exports = processPaymentInstruction;

