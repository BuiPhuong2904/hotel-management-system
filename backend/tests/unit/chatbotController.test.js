const { test } = require('node:test');
const assert = require('node:assert/strict');
const RoomTypeModel = require('../../models/roomTypeModel');
const ServiceModel = require('../../models/serviceModel');
const rules = require('../../utils/bookingRules');
const gemini = require('../../utils/gemini');
const chatbotController = require('../../controllers/chatbotController');

test('chatbot sends function declaration schemas in Gemini REST enum format', async (t) => {
  const originals = {
    roomTypes: RoomTypeModel.getAll,
    services: ServiceModel.getAll,
    readSettings: rules.readSettings,
    generateContent: gemini.generateContent,
  };
  let request;

  RoomTypeModel.getAll = async () => [];
  ServiceModel.getAll = async () => [];
  rules.readSettings = async () => ({
    checkInTime: '14:00:00',
    checkOutTime: '12:00:00',
    surchargeRate: 0.2,
    foreignerRate: 1.5,
    minDepositRate: 0.3,
    earlyRate: 0.1,
    lateRate: 0.1,
  });
  gemini.generateContent = async (input) => {
    request = input;
    return { candidates: [{ content: { parts: [{ text: 'Xin chào!' }] } }] };
  };

  t.after(() => {
    RoomTypeModel.getAll = originals.roomTypes;
    ServiceModel.getAll = originals.services;
    rules.readSettings = originals.readSettings;
    gemini.generateContent = originals.generateContent;
  });

  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await chatbotController.chat(
    { body: { message: 'Xin chào' }, ip: 'chatbot-controller-schema-test' },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.reply, 'Xin chào!');
  const declarations = request.tools[0].functionDeclarations;
  assert.deepEqual(declarations.map(({ parameters }) => parameters.type), ['OBJECT', 'OBJECT']);
  assert.deepEqual(
    declarations.map(({ parameters }) => Object.values(parameters.properties).map(({ type }) => type)),
    [
      ['STRING', 'STRING'],
      ['STRING', 'STRING', 'STRING', 'INTEGER', 'BOOLEAN'],
    ]
  );
});
