// Data-access layer for Amazon DynamoDB.
//
// On EC2, no access keys are stored in this code or on the server.
// The AWS SDK automatically picks up temporary credentials from the
// IAM role attached to the EC2 instance (through the instance metadata
// service, IMDSv2).

const { DynamoDBClient, DescribeTableCommand } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  ScanCommand,
  GetCommand,
  PutCommand
} = require('@aws-sdk/lib-dynamodb');
const { AWS_REGION, TABLE_NAME, DYNAMODB_ENDPOINT } = require('./config');

const baseClient = new DynamoDBClient({ region: AWS_REGION, endpoint: DYNAMODB_ENDPOINT });
const docClient = DynamoDBDocumentClient.from(baseClient, {
  marshallOptions: { removeUndefinedValues: true }
});

// Return every club in the table. Scan is fine for a small directory;
// the loop follows LastEvaluatedKey so results are never cut off at 1 MB.
async function listClubs() {
  const items = [];
  let startKey;
  do {
    const res = await docClient.send(
      new ScanCommand({ TableName: TABLE_NAME, ExclusiveStartKey: startKey })
    );
    items.push(...(res.Items || []));
    startKey = res.LastEvaluatedKey;
  } while (startKey);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

async function getClub(clubId) {
  const res = await docClient.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { clubId } })
  );
  return res.Item || null;
}

// Insert a new club. The condition guarantees we never overwrite an
// existing item that happens to share the same id.
async function createClub(club) {
  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: club,
      ConditionExpression: 'attribute_not_exists(clubId)'
    })
  );
  return club;
}

// Used by the health check to prove the app can reach the table.
async function describeTable() {
  const res = await baseClient.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
  return {
    name: res.Table.TableName,
    status: res.Table.TableStatus,
    itemCount: res.Table.ItemCount
  };
}

module.exports = { listClubs, getClub, createClub, describeTable };
