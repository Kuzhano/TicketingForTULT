-- CreateEnum
CREATE TYPE "Role" AS ENUM ('mahasiswa', 'teknisi', 'admin');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('Menunggu', 'Diproses', 'Selesai', 'Tervalidasi');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "lantai" TEXT NOT NULL,
    "ruangan" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "namaFileBukti" TEXT,
    "status" "TicketStatus" NOT NULL DEFAULT 'Menunggu',
    "waktuAju" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "technicianId" TEXT,
    "waktuKlaim" TIMESTAMP(3),
    "catatanTeknisi" TEXT,
    "namaFileFotoPerbaikan" TEXT,
    "tanggalDokumentasi" TIMESTAMP(3),
    "alasanPenolakan" TEXT,

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
