-- CreateTable
CREATE TABLE "online_peaks" (
    "hour" TIMESTAMP(3) NOT NULL,
    "scope" VARCHAR(130) NOT NULL,
    "people" INTEGER NOT NULL,

    CONSTRAINT "online_peaks_pkey" PRIMARY KEY ("hour","scope")
);
