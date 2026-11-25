import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

export class CreatePacienteDto {
  @IsString()
  cpf!: string;

  @IsString()
  nome!: string;

  @IsInt()
  idade!: number;

  @IsOptional()
  @IsString()
  convenio?: string;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
