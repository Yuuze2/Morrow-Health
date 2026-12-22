-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AssessmentStatus" AS ENUM ('draft', 'completed');

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('female', 'male');

-- CreateEnum
CREATE TYPE "Goal" AS ENUM ('lose', 'maintain');

-- CreateEnum
CREATE TYPE "ExerciseFrequency" AS ENUM ('never', 'monthly', 'weekly', 'daily');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('inactive', 'active');

-- CreateTable
CREATE TABLE "app_users" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "token_hash" BYTEA NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "assessments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "AssessmentStatus" NOT NULL DEFAULT 'draft',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "sex" "Sex",
    "age" SMALLINT,
    "goal" "Goal",
    "height_cm" SMALLINT,
    "weight_100g" SMALLINT,
    "target_weight_100g" SMALLINT,
    "exercise_frequency" "ExerciseFrequency",
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_results" (
    "assessment_id" UUID NOT NULL,
    "source_revision" INTEGER NOT NULL,
    "algorithm_version" VARCHAR(32) NOT NULL,
    "bmi" DECIMAL(5,2) NOT NULL,
    "daily_calories" INTEGER NOT NULL,
    "target_date" DATE NOT NULL,
    "generated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "assessment_results_pkey" PRIMARY KEY ("assessment_id","source_revision")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "user_id" UUID NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'inactive',
    "first_activated_at" TIMESTAMPTZ(3),

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessments_user_id_key" ON "assessments"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessments_id_revision_key" ON "assessments"("id", "revision");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "assessment_results" ADD CONSTRAINT "assessment_results_assessment_id_source_revision_fkey" FOREIGN KEY ("assessment_id", "source_revision") REFERENCES "assessments"("id", "revision") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- 整组、前缀和版本是在同一行上成立的不变量。
ALTER TABLE sessions ADD CONSTRAINT session_validity CHECK (
  octet_length(token_hash) = 32 AND expires_at > created_at AND revoked_at >= created_at
);
ALTER TABLE assessments
  ADD CONSTRAINT answer_bounds CHECK (
    age BETWEEN 18 AND 99 AND height_cm BETWEEN 90 AND 243
    AND weight_100g BETWEEN 250 AND 3000 AND target_weight_100g BETWEEN 250 AND 3000
  ),
  ADD CONSTRAINT step_groups CHECK (
    num_nonnulls(sex, age) IN (0, 2)
    AND num_nonnulls(goal, height_cm, weight_100g, target_weight_100g) IN (0, 4)
  ),
  ADD CONSTRAINT step_prefix CHECK (
    (goal IS NULL OR sex IS NOT NULL) AND (exercise_frequency IS NULL OR goal IS NOT NULL)
  ),
  ADD CONSTRAINT revision_consistency CHECK (
    CASE num_nonnulls(sex, goal, exercise_frequency)
      WHEN 0 THEN revision = 0
      ELSE revision >= num_nonnulls(sex, goal, exercise_frequency)
    END
  ),
  ADD CONSTRAINT completion_valid CHECK (
    status <> 'completed' OR (exercise_frequency IS NOT NULL AND (
      (goal = 'lose' AND target_weight_100g < weight_100g) OR
      (goal = 'maintain' AND target_weight_100g = weight_100g)
    ))
  );
ALTER TABLE assessment_results ADD CONSTRAINT result_values CHECK (
  source_revision >= 3 AND btrim(algorithm_version) <> '' AND bmi > 0 AND bmi < 1000
  AND daily_calories > 0 AND isfinite(target_date)
  AND target_date >= (generated_at AT TIME ZONE 'UTC')::date
);
ALTER TABLE subscriptions ADD CONSTRAINT subscription_active_time CHECK (
  status <> 'active' OR first_activated_at IS NOT NULL
);
