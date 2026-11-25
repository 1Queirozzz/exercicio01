import {
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateConsultaDto {
  @IsString()
  codigoAtendimento!: string;

  @IsMongoId()
  pacientId!: string;

  @IsMongoId()
  medicoId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  valorCobrado!: number;

  @IsOptional()
  @IsString()
  status?: string;
}
