-- Davet edilen kisinin kayit olunca eklenecegi birimler (Team.id listesi).
ALTER TABLE "invitations" ADD COLUMN "teamIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
