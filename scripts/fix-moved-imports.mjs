import fs from "node:fs";

const fixes = {
  "src/lib/ai/__tests__/visionTestMode.test.ts": [["from '../visionService'", "from '@/lib/ai/visionService'"]],
  "src/lib/ai/__tests__/visionJson.test.ts": [["from '../visionJson'", "from '@/lib/ai/visionJson'"]],
  "src/lib/ai/__tests__/visionPayloadPrep.test.ts": [["from '../visionPayloadPrep'", "from '@/lib/ai/visionPayloadPrep'"]],
  "src/lib/calculations/__tests__/calculationFormulas.test.ts": [
    ["from '../../services/calculationFormulas'", "from '@/lib/calculations/calculationFormulas'"],
  ],
  "src/lib/calculations/__tests__/doorCounting.test.ts": [["from '../doorCounting'", "from '@/lib/calculations/doorCounting'"]],
  "src/lib/calculations/__tests__/roomMetrics.test.ts": [
    ["from '../roomMetrics'", "from '@/lib/calculations/roomMetrics'"],
    ["from '../roomInputBuilder'", "from '@/lib/calculations/roomInputBuilder'"],
  ],
  "src/lib/calculations/__tests__/boqI18n.test.ts": [["from '../boqI18n'", "from '@/lib/calculations/boqI18n'"]],
  "src/lib/calculations/__tests__/visionElementsBoq.test.ts": [
    ["from '../roomInputBuilder'", "from '@/lib/calculations/roomInputBuilder'"],
    ["from '../calculationFormulas'", "from '@/lib/calculations/calculationFormulas'"],
    ["from '../roomMetrics'", "from '@/lib/calculations/roomMetrics'"],
  ],
  "src/services/__tests__/uploadAccess.test.ts": [["from '../uploadAccess'", "from '@/services/uploadAccess'"]],
  "src/services/__tests__/itemAccuracy.test.ts": [["from '../itemAccuracy'", "from '@/services/itemAccuracy'"]],
  "src/services/__tests__/projectNamingService.test.ts": [
    ["from '../projectNamingService'", "from '@/services/projectNamingService'"],
  ],
};

for (const [file, pairs] of Object.entries(fixes)) {
  let text = fs.readFileSync(file, "utf8");
  for (const [from, to] of pairs) text = text.split(from).join(to);
  fs.writeFileSync(file, text);
}

const controllers = [
  "src/services/http/authController.ts",
  "src/services/http/projectController.ts",
  "src/services/http/adminController.ts",
];
for (const file of controllers) {
  let text = fs.readFileSync(file, "utf8");
  text = text.replace("import type { Response } from 'express';", "import type { HttpResponse } from '@/lib/http/types';");
  text = text.replaceAll("res: Response", "res: HttpResponse");
  text = text.replace("req.files as Express.Multer.File[] | undefined", "req.files");
  fs.writeFileSync(file, text);
}

console.log("imports and controller types updated");
