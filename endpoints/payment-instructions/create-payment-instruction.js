const { createHandler } = require('@app-core/server');
const processPaymentInstructionService = require('../../services/payment-instructions/process-payment-instruction');

module.exports = createHandler({
  path: '/payment-instructions',
  method: 'post',
  async handler(rc, helpers) {
    // Extract payload from request body
    const payload = rc.body;

    // Process the payment instruction
    const response = await processPaymentInstructionService(payload);

    // Determine HTTP status code based on transaction status
    // 200 for successful (AP00) and pending (AP02) transactions
    // 400 for all validation errors and parsing failures
    const httpStatus =
      response.status === 'failed'
        ? helpers.http_statuses.HTTP_400_BAD_REQUEST
        : helpers.http_statuses.HTTP_200_OK;

    return {
      status: httpStatus,
      data: response,
    };
  },
});
