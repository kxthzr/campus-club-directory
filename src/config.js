// Central configuration. Values come from environment variables
// (set in deploy/campus-club-directory.service on EC2) with safe defaults.

module.exports = {
  PORT: parseInt(process.env.PORT, 10) || 3000,
  AWS_REGION: process.env.AWS_REGION || 'us-east-2',
  TABLE_NAME: process.env.TABLE_NAME || 'CampusClubs',
  // Only for local testing against DynamoDB Local; leave unset on EC2.
  DYNAMODB_ENDPOINT: process.env.DYNAMODB_ENDPOINT || undefined,

  // Categories allowed in the directory. The frontend reads this list
  // from GET /api/categories so both sides always agree.
  CATEGORIES: [
    'Academic',
    'Arts',
    'Cultural',
    'Professional',
    'Service',
    'Social',
    'Sports',
    'Technology'
  ]
};
