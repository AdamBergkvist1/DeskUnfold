import { createFakeWindowsPort } from "./fakeWindowsPort";
import { describeWindowsPortContract } from "./windowsPort.contract";

describeWindowsPortContract("fake", async () => {
  const fake = createFakeWindowsPort();
  const root = "C:\\Users\\test\\Desktop";
  fake.addFolder(root);
  const at = (relativePath: string) => `${root}\\${relativePath}`;

  return {
    port: fake.port,
    fixture: {
      root,
      makeFolder: async (path, attributes) => fake.addFolder(at(path), attributes),
      makeFile: async (path, attributes) => fake.addFile(at(path), attributes),
      makeShortcut: async (path, target) => fake.addShortcut(at(path), target),
      remove: async (path) => fake.remove(at(path)),
      denyAccess: async (path) => fake.denyAccess(at(path)),
    },
  };
});
