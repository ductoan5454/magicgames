-- Imported game license details (SPDX ids, license file path)
ALTER TABLE "licenses" ADD COLUMN     "assetSpdx" VARCHAR(40),
ADD COLUMN     "licenseFilePath" TEXT,
ADD COLUMN     "spdx" VARCHAR(40);
