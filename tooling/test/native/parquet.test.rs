// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use arrow_array::{Array, Date32Array, Decimal128Array, RecordBatch};
use arrow_schema::{DataType, Field, Schema};
use parquet::arrow::{ArrowWriter, arrow_reader::ParquetRecordBatchReaderBuilder};
use std::{fs::File, sync::Arc};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

pub fn write(path: &str) -> Result<()> {
  let amounts = Decimal128Array::from(vec![Some(12345_i128), None, Some(-100)])
    .with_precision_and_scale(12, 2)?;
  let dates = Date32Array::from(vec![Some(0), Some(1), None]);
  let schema = Arc::new(Schema::new(vec![
    Field::new("amount", DataType::Decimal128(12, 2), true),
    Field::new("day", DataType::Date32, true),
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
  assert_eq!(batch.num_rows(), 3);

  let amounts = batch
    .column(0)
    .as_any()
    .downcast_ref::<Decimal128Array>()
    .ok_or("parquet.amount")?;
  let days = batch
    .column(1)
    .as_any()
    .downcast_ref::<Date32Array>()
    .ok_or("parquet.day")?;

  assert_eq!(amounts.data_type(), &DataType::Decimal128(12, 2));
  assert_eq!(amounts.value(0), 12345);
  assert!(amounts.is_null(1));
  assert_eq!(amounts.value(2), -100);
  assert_eq!(days.value(0), 0);
  assert_eq!(days.value(1), 1);
  assert!(days.is_null(2));
  assert!(reader.next().is_none());
  Ok(())
}
