// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

#[path = "fixtures/parquet.fixture.rs"]
mod fixture;

use self::fixture::{
  AMOUNT_COLUMN, AMOUNT_FIELD, AMOUNTS, DAY_COLUMN, DAY_FIELD, DAYS, PRECISION, SCALE,
};
use arrow_array::{Array, Date32Array, Decimal128Array, RecordBatch};
use arrow_schema::{DataType, Field, Schema};
use parquet::arrow::{ArrowWriter, arrow_reader::ParquetRecordBatchReaderBuilder};
use std::{fs::File, sync::Arc};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

pub fn write(path: &str) -> Result<()> {
  let amounts =
    Decimal128Array::from(AMOUNTS.to_vec()).with_precision_and_scale(PRECISION, SCALE)?;
  let dates = Date32Array::from(DAYS.to_vec());
  let schema = Arc::new(Schema::new(vec![
    Field::new(AMOUNT_FIELD, DataType::Decimal128(PRECISION, SCALE), true),
    Field::new(DAY_FIELD, DataType::Date32, true),
  ]));
  let batch = RecordBatch::try_new(schema.clone(), vec![Arc::new(amounts), Arc::new(dates)])?;

  let mut writer = ArrowWriter::try_new(File::create(path)?, schema, None)?;
  writer.write(&batch)?;
  writer.close()?;
  Ok(())
}

pub fn read(path: &str) -> Result<()> {
  let mut reader = ParquetRecordBatchReaderBuilder::try_new(File::open(path)?)?.build()?;
  let batch = reader.next().ok_or("parquet.empty")??;
  assert_eq!(batch.num_rows(), AMOUNTS.len());

  let amounts = batch
    .column(AMOUNT_COLUMN)
    .as_any()
    .downcast_ref::<Decimal128Array>()
    .ok_or("parquet.amount")?;
  let days = batch
    .column(DAY_COLUMN)
    .as_any()
    .downcast_ref::<Date32Array>()
    .ok_or("parquet.day")?;

  assert_eq!(amounts.data_type(), &DataType::Decimal128(PRECISION, SCALE));
  for (index, expected) in AMOUNTS.into_iter().enumerate() {
    match expected {
      Some(value) => assert_eq!(amounts.value(index), value),
      None => assert!(amounts.is_null(index)),
    }
  }
  for (index, expected) in DAYS.into_iter().enumerate() {
    match expected {
      Some(value) => assert_eq!(days.value(index), value),
      None => assert!(days.is_null(index)),
    }
  }
  assert!(reader.next().is_none());
  Ok(())
}
